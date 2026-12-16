// As chamadas do recorte (plano da API `removedor-de-fundo`): o pedido (`POST`), o envio da foto reduzida ao
// bucket (`PUT` na `envio_url`) e a consulta do estado a cada 1,5 s, por até 180 s.
// Sem sessão, as rotas `/public/...` levam o `visitante_id` (e o token do Turnstile no pedido); com sessão, as
// rotas `/me/...` vão por `chamarApi`, com `Authorization` e `X-Tenant-ID`, e um `401` encerra a sessão.

import { ApiError, chamarApi, urlDaApi } from '../../lib/api';
import type { TipoDaImagem } from './tipos';

export const INTERVALO_DA_CONSULTA = 1500;
export const PRAZO_DA_CONSULTA = 180_000;

/** Quem pede o recorte: a sessão do Tools, ou o visitante sem cadastro. */
export type Acesso = { sessao: true } | { sessao: false; visitanteId: string };

export interface PedidoDoRecorte {
  tipo: TipoDaImagem;
  largura: number;
  altura: number;
  tamanho: number;
}

export interface RecorteCriado {
  id: string;
  envio_url: string;
}

export type FimDoRecorte =
  | { status: 'pronto'; mascara: string; largura: number; altura: number }
  | { status: 'sem_objeto' };

/**
 * Por que o recorte não terminou: `recusado` (a API respondeu um erro, com `status` e o `error` do corpo),
 * `falhou` (estado `falhou` ou `expirado`, ou o `PUT` recusado), `tempo` (180 s sem fim), `rede` (o `fetch`
 * não completou) ou `cancelado` (a pessoa saiu da página).
 */
export type MotivoDaFalha = 'recusado' | 'falhou' | 'tempo' | 'rede' | 'cancelado';

export class FalhaDoRecorte extends Error {
  constructor(
    readonly motivo: MotivoDaFalha,
    readonly status?: number,
    readonly erro?: string,
    /** O corpo JSON da recusa (traz o `nivel` do `429 limite_diario`). */
    readonly corpo?: unknown,
  ) {
    super(erro ?? motivo);
    this.name = 'FalhaDoRecorte';
  }
}

function paraFalha(erro: unknown): FalhaDoRecorte {
  if (erro instanceof FalhaDoRecorte) return erro;
  if (erro instanceof ApiError) return new FalhaDoRecorte('recusado', erro.status, erro.error, erro.corpo);
  return new FalhaDoRecorte('rede');
}

/** Chamada a uma rota pública: sem `Authorization` nem `X-Tenant-ID`, mesmo com sessão guardada. */
export async function chamarPublica<T>(caminho: string, corpo?: unknown): Promise<T> {
  const resposta = await fetch(urlDaApi(caminho), {
    method: corpo === undefined ? 'GET' : 'POST',
    headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (!resposta.ok) {
    const lido: unknown = await resposta.json().catch(() => null);
    const erro = typeof lido === 'object' && lido !== null ? (lido as { error?: unknown }).error : undefined;
    throw new ApiError(resposta.status, typeof erro === 'string' ? erro : undefined, lido ?? undefined);
  }
  return (await resposta.json()) as T;
}

/** `POST` do recorte. Sem sessão, o token do Turnstile vale para este pedido só. */
export async function criarRecorte(acesso: Acesso, pedido: PedidoDoRecorte, token: string): Promise<RecorteCriado> {
  try {
    const criado = acesso.sessao
      ? await chamarApi<RecorteCriado>('/me/tools/recortes', { method: 'POST', body: pedido })
      : await chamarPublica<RecorteCriado>('/public/tools/recortes', {
          visitante_id: acesso.visitanteId,
          ...pedido,
          turnstile_token: token,
        });
    if (typeof criado?.id !== 'string' || typeof criado?.envio_url !== 'string') throw new FalhaDoRecorte('falhou');
    return criado;
  } catch (erro) {
    throw paraFalha(erro);
  }
}

/** `PUT` da foto reduzida na URL assinada: só o `Content-Type`, que a assinatura confere. */
export async function enviarFoto(envioUrl: string, jpeg: Blob): Promise<void> {
  let resposta: Response;
  try {
    resposta = await fetch(envioUrl, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: jpeg });
  } catch {
    throw new FalhaDoRecorte('rede');
  }
  if (resposta.status !== 200) throw new FalhaDoRecorte('falhou', resposta.status);
}

function esperar(ms: number, sinal: AbortSignal): Promise<void> {
  return new Promise((resolver, rejeitar) => {
    if (sinal.aborted) {
      rejeitar(new FalhaDoRecorte('cancelado'));
      return;
    }
    const relogio = setTimeout(() => {
      sinal.removeEventListener('abort', aoCancelar);
      resolver();
    }, ms);
    function aoCancelar() {
      clearTimeout(relogio);
      rejeitar(new FalhaDoRecorte('cancelado'));
    }
    sinal.addEventListener('abort', aoCancelar, { once: true });
  });
}

interface EstadoDoRecorte {
  status?: unknown;
  mascara?: unknown;
  largura?: unknown;
  altura?: unknown;
}

/**
 * Consulta o estado a cada 1,5 s a partir de agora (o fim do `PUT`): a n-ésima consulta sai em n × 1,5 s, e a
 * última em 180 s. `aguardando_envio` e `processando` seguem esperando; `pronto` e `sem_objeto` terminam;
 * qualquer outro estado é falha.
 */
export async function esperarRecorte(acesso: Acesso, id: string, sinal: AbortSignal): Promise<FimDoRecorte> {
  const inicio = Date.now();
  const caminho = acesso.sessao
    ? `/me/tools/recortes/${encodeURIComponent(id)}`
    : `/public/tools/recortes/${encodeURIComponent(id)}?visitante_id=${encodeURIComponent(acesso.visitanteId)}`;

  for (let vez = 1; vez * INTERVALO_DA_CONSULTA <= PRAZO_DA_CONSULTA; vez++) {
    await esperar(Math.max(0, inicio + vez * INTERVALO_DA_CONSULTA - Date.now()), sinal);
    let estado: EstadoDoRecorte;
    try {
      estado = acesso.sessao
        ? await chamarApi<EstadoDoRecorte>(caminho)
        : await chamarPublica<EstadoDoRecorte>(caminho);
    } catch (erro) {
      throw paraFalha(erro);
    }
    if (sinal.aborted) throw new FalhaDoRecorte('cancelado');

    if (estado.status === 'aguardando_envio' || estado.status === 'processando') continue;
    if (estado.status === 'sem_objeto') return { status: 'sem_objeto' };
    if (estado.status === 'pronto' && typeof estado.mascara === 'string' && estado.mascara !== '') {
      return {
        status: 'pronto',
        mascara: estado.mascara,
        largura: Number(estado.largura),
        altura: Number(estado.altura),
      };
    }
    throw new FalhaDoRecorte('falhou', undefined, typeof estado.status === 'string' ? estado.status : undefined);
  }
  throw new FalhaDoRecorte('tempo');
}
