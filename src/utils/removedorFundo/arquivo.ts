// O arquivo baixado (door 1): o formato vem do tipo e do fundo, e o nome, da foto original.

import type { EscolhaDoFundo, TipoDaImagem } from './tipos';

export const BRANCO = '#FFFFFF';

export interface FormatoDoResultado {
  mime: 'image/png' | 'image/jpeg';
  extensao: 'png' | 'jpg';
  /** A cor que preenche o fundo; `null` é transparente. */
  corDoFundo: string | null;
}

/** Logo sai só em PNG transparente; nos outros tipos, "Transparente" é PNG e "Branco" e "Cor" são JPG. */
export function formatoDoResultado(tipo: TipoDaImagem, fundo: EscolhaDoFundo, cor: string): FormatoDoResultado {
  if (tipo === 'logo' || fundo === 'transparente') return { mime: 'image/png', extensao: 'png', corDoFundo: null };
  return { mime: 'image/jpeg', extensao: 'jpg', corDoFundo: fundo === 'branco' ? BRANCO : cor };
}

/** `<nome sem a última extensão>-sem-fundo.<extensão>`. */
export function nomeDoResultado(nomeOriginal: string, extensao: 'png' | 'jpg'): string {
  const ponto = nomeOriginal.lastIndexOf('.');
  const base = ponto > 0 ? nomeOriginal.slice(0, ponto) : nomeOriginal;
  return `${base}-sem-fundo.${extensao}`;
}
