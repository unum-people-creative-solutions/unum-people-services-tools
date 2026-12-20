// O logo do negócio vai para o aparelho reduzido: PNG de no máximo 400 px no lado maior, sem ser aumentado.

import type { LogoLido } from '../qr/logo';
import { LADO_MAXIMO_DO_LOGO, type Logo } from './negocio';

/** O tamanho de uma imagem que cabe em `LADO_MAXIMO_DO_LOGO`, com a mesma proporção; menor que isso fica como está. */
export function tamanhoDoLogo(largura: number, altura: number): { largura: number; altura: number } {
  const escala = Math.min(1, LADO_MAXIMO_DO_LOGO / Math.max(largura, altura));
  return { largura: Math.max(1, Math.round(largura * escala)), altura: Math.max(1, Math.round(altura * escala)) };
}

/** Desenha o logo lido no tamanho reduzido e o devolve como PNG, pronto para guardar. */
export function reduzirLogo({ imagem, largura, altura }: Pick<LogoLido, 'imagem' | 'largura' | 'altura'>): Logo {
  const tamanho = tamanhoDoLogo(largura, altura);
  const canvas = document.createElement('canvas');
  canvas.width = tamanho.largura;
  canvas.height = tamanho.altura;
  const contexto = canvas.getContext('2d');
  if (!contexto) throw new Error('O navegador não abriu o canvas.');
  contexto.drawImage(imagem, 0, 0, tamanho.largura, tamanho.altura);
  return { dataUrl: canvas.toDataURL('image/png'), ...tamanho };
}
