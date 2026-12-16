// O que o removedor de fundo guarda no aparelho (`tools-removedor:v1`): só o `visitante_id` e o último tipo
// escolhido. A imagem, o JPEG reduzido e a máscara vivem só na memória da página. Toda leitura e escrita fica
// dentro de try/catch: armazenamento bloqueado ou cheio não pode derrubar a tela.

import { ehTipoDaImagem, type TipoDaImagem } from './tipos';

export const CHAVE_DO_REMOVEDOR = 'tools-removedor:v1';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface PreferenciasGuardadas {
  /** `null` quando não há, ou quando o guardado não é um UUID v4. */
  visitanteId: string | null;
  /** `null` quando não há, ou quando o guardado não é um dos 4 tipos. */
  tipo: TipoDaImagem | null;
}

/** Lê o texto guardado. Cada campo inválido vale como ausente; texto que não é JSON, como nada guardado. */
export function lerPreferenciasDoTexto(texto: string | null): PreferenciasGuardadas {
  const nada: PreferenciasGuardadas = { visitanteId: null, tipo: null };
  if (!texto) return nada;
  let lido: unknown;
  try {
    lido = JSON.parse(texto);
  } catch {
    return nada;
  }
  if (typeof lido !== 'object' || lido === null || Array.isArray(lido)) return nada;
  const { visitante_id: visitanteId, tipo } = lido as Record<string, unknown>;
  return {
    visitanteId: typeof visitanteId === 'string' && UUID_V4.test(visitanteId) ? visitanteId : null,
    tipo: ehTipoDaImagem(tipo) ? tipo : null,
  };
}

/** O texto guardado, ou `null` se não há ou o navegador não deixa ler. */
export function lerTextoDoRemovedor(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_DO_REMOVEDOR);
  } catch {
    return null;
  }
}

/** O texto que fica guardado: só os dois campos, cada um só quando há. Quem tem sessão não tem `visitante_id`. */
export function textoDasPreferencias(visitanteId: string | null, tipo: TipoDaImagem | null): string {
  return JSON.stringify({
    ...(visitanteId ? { visitante_id: visitanteId } : {}),
    ...(tipo ? { tipo } : {}),
  });
}

export function gravarPreferencias(visitanteId: string | null, tipo: TipoDaImagem | null): void {
  try {
    window.localStorage.setItem(CHAVE_DO_REMOVEDOR, textoDasPreferencias(visitanteId, tipo));
  } catch {
    // Cota cheia ou armazenamento bloqueado: o recorte segue com o id da memória; só não volta na próxima visita.
  }
}

export function novoVisitanteId(): string {
  return crypto.randomUUID();
}
