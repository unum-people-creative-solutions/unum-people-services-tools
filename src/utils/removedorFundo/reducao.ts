// A foto reduzida que vai à API (door 1): JPEG com o lado maior em no máximo 1024 px e no máximo 2 MB.
// Só ela sai do aparelho; a original fica na página para a composição.

import { novoCanvas, paraBlob, type ImagemAberta } from './imagem';

export const LADO_DO_ENVIO = 1024;
/** 2 MB, como a API conta (`tamanho` até 2 097 152). */
export const LIMITE_DO_ENVIO = 2 * 1024 * 1024;

/** Da maior para a menor: a primeira que couber nos 2 MB. */
const QUALIDADES = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1];

/** O tamanho com o lado maior em no máximo `maximo`, na mesma proporção, arredondado ao inteiro mais próximo. */
export function medidasReduzidas(largura: number, altura: number, maximo: number): { largura: number; altura: number } {
  if (Math.max(largura, altura) <= maximo) return { largura, altura };
  if (largura >= altura) return { largura: maximo, altura: Math.max(1, Math.round((altura * maximo) / largura)) };
  return { largura: Math.max(1, Math.round((largura * maximo) / altura)), altura: maximo };
}

export interface FotoReduzida {
  jpeg: Blob;
  largura: number;
  altura: number;
  /** O tamanho em bytes do JPEG: é o `tamanho` pedido à API e o que o `PUT` envia. */
  tamanho: number;
}

/** Reduz e codifica em JPEG, recodificando com qualidade menor até caber em 2 MB. */
export async function reduzirFoto(foto: ImagemAberta): Promise<FotoReduzida> {
  const { largura, altura } = medidasReduzidas(foto.largura, foto.altura, LADO_DO_ENVIO);
  const { canvas, ctx } = novoCanvas(largura, altura);
  // O JPEG não tem transparência: o fundo transparente de um PNG sairia preto. Branco é o que a pessoa vê.
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, largura, altura);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(foto.fonte, 0, 0, largura, altura);

  for (const qualidade of QUALIDADES) {
    const jpeg = await paraBlob(canvas, 'image/jpeg', qualidade);
    if (jpeg.size <= LIMITE_DO_ENVIO) return { jpeg, largura, altura, tamanho: jpeg.size };
  }
  throw new Error('A foto reduzida não coube em 2 MB.');
}
