// A composição do resultado (door 1): a máscara da API, ampliada com suavização, aplicada à foto original no
// tamanho final (o da original, com o lado maior em no máximo 4096 px), com o fundo escolhido.

import { novoCanvas, type ImagemAberta } from './imagem';
import { medidasReduzidas } from './reducao';

/** Acima disso o canvas falha em celulares simples. */
export const LADO_DO_RESULTADO = 4096;

export function tamanhoDoResultado(largura: number, altura: number): { largura: number; altura: number } {
  return medidasReduzidas(largura, altura, LADO_DO_RESULTADO);
}

/** O que a composição precisa para redesenhar o resultado a cada troca de fundo, sem chamar a API. */
export interface Recorte {
  largura: number;
  altura: number;
  /** RGBA da foto original no tamanho final. */
  pixels: Uint8ClampedArray;
  /** A máscara no tamanho final: um valor por pixel (0 é fundo, 255 é o objeto). */
  mascara: Uint8ClampedArray;
}

/** Desenha a foto e a máscara no tamanho final e guarda os pixels das duas. */
export function prepararRecorte(original: ImagemAberta, mascara: ImagemAberta): Recorte {
  const { largura, altura } = tamanhoDoResultado(original.largura, original.altura);

  const foto = novoCanvas(largura, altura);
  foto.ctx.imageSmoothingEnabled = true;
  foto.ctx.imageSmoothingQuality = 'high';
  foto.ctx.drawImage(original.fonte, 0, 0, largura, altura);
  const pixels = foto.ctx.getImageData(0, 0, largura, altura).data;

  const ampliada = novoCanvas(largura, altura);
  ampliada.ctx.imageSmoothingEnabled = true;
  ampliada.ctx.imageSmoothingQuality = 'high';
  ampliada.ctx.drawImage(mascara.fonte, 0, 0, largura, altura);
  const rgba = ampliada.ctx.getImageData(0, 0, largura, altura).data;
  // A máscara é cinza: o canal vermelho basta, e guardar um byte por pixel poupa memória no celular.
  const valores = new Uint8ClampedArray(largura * altura);
  for (let i = 0, j = 0; j < valores.length; i += 4, j++) valores[j] = rgba[i];

  return { largura, altura, pixels, mascara: valores };
}

function corEmRgb(cor: string): [number, number, number] {
  const hex = /^#?([0-9a-f]{6})$/i.exec(cor.trim());
  const n = hex ? parseInt(hex[1], 16) : 0xffffff;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Aplica a máscara a cada pixel. Sem fundo (`null`), o alfa vira alfa × máscara e a cor fica. Com fundo, a cor é a
 * mistura da foto com o fundo pela cobertura (alfa × máscara), e o alfa é 255. Arredonda ao inteiro mais próximo.
 * `mascara` tem um valor por pixel, ou é RGBA (usa o canal vermelho).
 */
export function comporPixels(
  original: Uint8ClampedArray,
  mascara: Uint8ClampedArray,
  fundo: string | null,
  saida: Uint8ClampedArray,
): void {
  const passo = mascara.length === original.length ? 4 : 1;
  const [fr, fg, fb] = fundo === null ? [0, 0, 0] : corEmRgb(fundo);
  for (let i = 0, j = 0; i < original.length; i += 4, j += passo) {
    const r = original[i];
    const g = original[i + 1];
    const b = original[i + 2];
    // cobertura em 255 × 255 avos
    const cobertura = original[i + 3] * mascara[j];
    if (fundo === null) {
      saida[i] = r;
      saida[i + 1] = g;
      saida[i + 2] = b;
      saida[i + 3] = Math.round(cobertura / 255);
    } else {
      const resto = 65025 - cobertura;
      saida[i] = Math.round((r * cobertura + fr * resto) / 65025);
      saida[i + 1] = Math.round((g * cobertura + fg * resto) / 65025);
      saida[i + 2] = Math.round((b * cobertura + fb * resto) / 65025);
      saida[i + 3] = 255;
    }
  }
}

/** Desenha o resultado no canvas (o da tela, que também é o do arquivo baixado). */
export function pintarRecorte(canvas: HTMLCanvasElement, recorte: Recorte, fundo: string | null): void {
  if (canvas.width !== recorte.largura) canvas.width = recorte.largura;
  if (canvas.height !== recorte.altura) canvas.height = recorte.altura;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imagem = ctx.createImageData(recorte.largura, recorte.altura);
  comporPixels(recorte.pixels, recorte.mascara, fundo, imagem.data);
  ctx.putImageData(imagem, 0, 0);
}
