// Apoio dos testes da página do removedor de fundo: a API do recorte simulada no `fetch`, o Turnstile, o relógio
// falso, a escolha do arquivo e a sessão. Nenhuma rede real.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';
import Page from '@/app/removedor-de-fundo/page';
import { apagarSessao, CHAVE_SESSAO } from '@/lib/sessao';
import {
  arquivoDeImagem,
  corSolida,
  desligarCanvasFalso,
  ligarCanvasFalso,
  mascaraFalsa,
  registrarMascara,
  type ImagemFalsa,
} from './canvasFalso';

export const API = 'https://api.exemplo.test';
export const ENVIO_URL = 'https://bucket.exemplo.test/entrada/rec-1?assinatura=abc';
export const ID = 'rec-1';
export const MASCARA_B64 = 'TUFTQ0FSQS1ERS1URVNURQ==';
export const CHAVE_REMOVEDOR = 'tools-removedor:v1';
export const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const SESSAO = { email: 'joana@exemplo.com', idToken: 'id-token-1', tenantId: 'conta-a' };
export const MENSAGEM_DE_FALHA = 'Não foi possível tirar o fundo agora. Tente de novo. Esse recorte não foi contado.';
export const TEXTO_DA_ESPERA = 'Tirando o fundo… pode levar até 30 segundos.';

export type RespostaFalsa = { status: number; corpo?: unknown } | 'rede';
type Pendente = Promise<RespostaFalsa>;

export interface Chamada {
  metodo: string;
  url: string;
  init: RequestInit;
  /** `Date.now()` (relógio falso) na hora da chamada. */
  t: number;
}

export type NivelFalso = 'sem_cadastro' | 'com_cadastro' | 'pagante';
const LIMITES: Record<NivelFalso, number> = { sem_cadastro: 2, com_cadastro: 6, pagante: 60 };

/** A resposta da cota com `restantes` recortes sobrando no nível. */
export function cotaDe(restantes: number, nivel: NivelFalso = 'sem_cadastro'): RespostaFalsa {
  const limite = LIMITES[nivel];
  return { status: 200, corpo: { nivel, limite, usados: limite - restantes, restantes } };
}

export const api = {
  chamadas: [] as Chamada[],
  post: { status: 201, corpo: { id: ID, envio_url: ENVIO_URL, envio_expira_em: 300, restantes: 1 } } as
    | RespostaFalsa
    | Pendente,
  put: { status: 200 } as RespostaFalsa | Pendente,
  /** Respostas do `GET` de consulta, na ordem; a última se repete. */
  consultas: [{ status: 200, corpo: { status: 'processando' } }] as Array<RespostaFalsa | Pendente>,
  /** Respostas do `GET` da cota, na ordem; a última se repete. */
  cotas: [cotaDe(2)] as Array<RespostaFalsa | Pendente>,
  /** Resposta do `GET /me/tenants`. */
  tenants: { status: 200, corpo: [] } as RespostaFalsa | Pendente,
};

export const posts = () => api.chamadas.filter((c) => c.metodo === 'POST' && /\/recortes$/.test(c.url));
export const puts = () => api.chamadas.filter((c) => c.metodo === 'PUT');
export const consultas = () =>
  api.chamadas.filter((c) => c.metodo === 'GET' && /\/recortes\/(?!cota)[^/?]+(\?|$)/.test(c.url));
export const cotas = () => api.chamadas.filter((c) => c.metodo === 'GET' && /\/recortes\/cota(\?|$)/.test(c.url));
export const chamadasDoTenants = () => api.chamadas.filter((c) => /\/me\/tenants$/.test(c.url));
export const chamadasDoRecorte = () => [...posts(), ...puts(), ...consultas()];

function responder(r: RespostaFalsa) {
  if (r === 'rede') throw new TypeError('Failed to fetch');
  return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.corpo ?? {} };
}

export const pronto = (largura = 1024, altura = 768): RespostaFalsa => ({
  status: 200,
  corpo: { status: 'pronto', mascara: MASCARA_B64, largura, altura },
});

export interface Widget {
  sitekey: string;
  action: string;
  callback: (token: string) => void;
}
export const turnstile = { widgets: [] as Widget[], reset: vi.fn(), render: vi.fn() };

/** Liga os dublês. Chame em `beforeEach`. */
export function prepararPagina(): void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-12-15T12:00:00-03:00'));
  ligarCanvasFalso();
  vi.stubEnv('NEXT_PUBLIC_API_URL', API);
  vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'chave-do-site');
  localStorage.clear();
  sessionStorage.clear();
  apagarSessao();
  api.chamadas = [];
  api.post = { status: 201, corpo: { id: ID, envio_url: ENVIO_URL, envio_expira_em: 300, restantes: 1 } };
  api.put = { status: 200 };
  api.consultas = [{ status: 200, corpo: { status: 'processando' } }];
  api.cotas = [cotaDe(2)];
  api.tenants = { status: 200, corpo: [] };
  registrarMascara(MASCARA_B64, mascaraFalsa(1024, 768, () => 255));

  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: string, init: RequestInit = {}) => {
      const url = String(entrada);
      const metodo = (init.method ?? 'GET').toUpperCase();
      api.chamadas.push({ metodo, url, init, t: Date.now() });
      if (metodo === 'POST' && /\/recortes$/.test(url)) return responder(await api.post);
      if (metodo === 'PUT') return responder(await api.put);
      if (/\/recortes\/cota/.test(url)) {
        const proxima = api.cotas.length > 1 ? api.cotas.shift()! : api.cotas[0];
        return responder(await proxima);
      }
      if (/\/recortes\//.test(url)) {
        const proxima = api.consultas.length > 1 ? api.consultas.shift()! : api.consultas[0];
        return responder(await proxima);
      }
      if (/\/me\/tenants$/.test(url)) return responder(await api.tenants);
      return responder({ status: 404, corpo: { error: 'rota_de_teste_desconhecida' } });
    }),
  );

  turnstile.widgets = [];
  turnstile.reset = vi.fn();
  turnstile.render = vi.fn((_: HTMLElement, opcoes: Widget) => {
    turnstile.widgets.push(opcoes);
    return `widget-${turnstile.widgets.length}`;
  });
  Object.defineProperty(window, 'turnstile', {
    configurable: true,
    value: { render: turnstile.render, reset: turnstile.reset, remove: vi.fn() },
  });
}

/** Desliga os dublês. Chame em `afterEach`. */
export function desmontarPagina(): void {
  vi.useRealTimers();
  desligarCanvasFalso();
  vi.unstubAllEnvs();
  Reflect.deleteProperty(window, 'turnstile');
  localStorage.clear();
}

export function entrarComSessao(sessao = SESSAO): void {
  localStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao));
}

/** Avança o relógio falso e deixa as promessas andarem, dentro do `act`. */
export async function avancar(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

export function abrirPagina() {
  return render(<Page />);
}

/**
 * A visita direta (sitemap, busca, favorito): o servidor manda o HTML da página e o navegador a hidrata. A primeira
 * pintura é a do servidor, que não sabe da sessão; o navegador a lê logo em seguida.
 */
export function abrirPaginaDoServidor() {
  const container = document.createElement('div');
  const html = renderToString(<Page />);
  container.innerHTML = html;
  document.body.appendChild(container);
  render(<Page />, { container, hydrate: true });
  return { html, container };
}

export const principal = () => within(screen.getByRole('main'));
export const campoDoArquivo = (container: HTMLElement = document.body) =>
  container.querySelector<HTMLInputElement>('input[type="file"]')!;
export const botaoTirar = () => principal().getByRole('button', { name: 'Tirar o fundo' });

export function fotoDe(largura: number, altura: number, cor: [number, number, number, number] = [200, 100, 50, 255]): ImagemFalsa {
  return { largura, altura, pixel: corSolida(cor) };
}

/** Escolhe o arquivo no campo "Escolher imagem" e espera a imagem abrir. */
export async function escolher(arquivo: File): Promise<void> {
  fireEvent.change(campoDoArquivo(), { target: { files: [arquivo] } });
  await avancar(0);
}

export async function escolherFoto(nome = 'vitrine.jpg', largura = 4000, altura = 3000): Promise<File> {
  const arquivo = arquivoDeImagem(nome, fotoDe(largura, altura));
  await escolher(arquivo);
  return arquivo;
}

/** O visitante passa no Turnstile: a Cloudflare chama o callback do último widget com o token. */
export function passarNoTurnstile(token = 'tok-1'): void {
  act(() => turnstile.widgets[turnstile.widgets.length - 1].callback(token));
}

export function marcarTipo(nome: 'Produto' | 'Logo' | 'Pessoa' | 'Outro'): void {
  fireEvent.click(principal().getByRole('radio', { name: nome }));
}

/** Usa "Tirar o fundo" e deixa a redução, o POST e o PUT andarem (sem avançar o relógio). */
export async function tirarOFundo(): Promise<void> {
  fireEvent.click(botaoTirar());
  await avancar(0);
}

/** Do zero até o resultado: escolhe a foto, passa no Turnstile, usa "Tirar o fundo" e recebe `pronto`. */
export async function chegarAoResultado({
  nome = 'vitrine.jpg',
  largura = 4000,
  altura = 3000,
  tipo = 'Produto',
  mascara,
}: {
  nome?: string;
  largura?: number;
  altura?: number;
  tipo?: 'Produto' | 'Logo' | 'Pessoa' | 'Outro';
  mascara?: (u: number, v: number) => number;
} = {}): Promise<File> {
  if (mascara) registrarMascara(MASCARA_B64, mascaraFalsa(1024, 768, mascara));
  api.consultas = [pronto()];
  const arquivo = await escolherFoto(nome, largura, altura);
  marcarTipo(tipo);
  if (turnstile.widgets.length > 0) passarNoTurnstile();
  await tirarOFundo();
  await avancar(1500);
  await avancar(0);
  return arquivo;
}

export function corpoDe(chamada: Chamada): Record<string, unknown> {
  return JSON.parse(chamada.init.body as string) as Record<string, unknown>;
}

export function cabecalhosDe(chamada: Chamada): Headers {
  return new Headers(chamada.init.headers);
}
