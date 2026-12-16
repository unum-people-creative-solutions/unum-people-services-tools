import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { comporPixels, prepararRecorte, tamanhoDoResultado } from '../composicao';
import { corSolida, desligarCanvasFalso, ligarCanvasFalso, mascaraFalsa, registro } from '@/test/canvasFalso';

beforeEach(() => ligarCanvasFalso());
afterEach(() => desligarCanvasFalso());

function aberta(largura: number, altura: number, pixel: (u: number, v: number) => [number, number, number, number]) {
  const falsa = { largura, altura, pixel };
  return { largura, altura, fonte: { falsa } as unknown as CanvasImageSource };
}

describe('composição do resultado (door 1)', () => {
  it('C18: a máscara de 1024 × 768 é ampliada a 3000 × 2250 com suavização alta', () => {
    const original = aberta(3000, 2250, corSolida([200, 100, 50, 255]));
    const mascara = aberta(1024, 768, mascaraFalsa(1024, 768, () => 255).pixel);

    const recorte = prepararRecorte(original, mascara);

    expect(recorte).toMatchObject({ largura: 3000, altura: 2250 });
    const desenhosDaMascara = registro.contextos.flatMap((c) => c.desenhos).filter((d) => d.fonte === mascara.fonte);
    expect(desenhosDaMascara).toHaveLength(1);
    expect(desenhosDaMascara[0]).toMatchObject({
      suavizacao: true,
      qualidade: 'high',
      x: 0,
      y: 0,
      largura: 3000,
      altura: 2250,
    });
    expect(desenhosDaMascara[0].fonte).not.toBe(original.fonte);
    // a foto original também vai ao tamanho final
    const desenhosDaFoto = registro.contextos.flatMap((c) => c.desenhos).filter((d) => d.fonte === original.fonte);
    expect(desenhosDaFoto).toHaveLength(1);
    expect(desenhosDaFoto[0]).toMatchObject({ x: 0, y: 0, largura: 3000, altura: 2250 });
  });

  it.each([
    [255, null, [200, 100, 50, 255]],
    [0, null, [200, 100, 50, 0]],
    [128, null, [200, 100, 50, 128]],
    [0, '#FFFFFF', [255, 255, 255, 255]],
    [255, '#FFFFFF', [200, 100, 50, 255]],
    [128, '#FFFFFF', [227, 177, 152, 255]],
    [0, '#FF0000', [255, 0, 0, 255]],
    [128, '#FF0000', [227, 50, 25, 255]],
  ])('C19: pixel (200, 100, 50, 255) com máscara %i e fundo %s → %j', (m, fundo, esperado) => {
    const original = new Uint8ClampedArray([200, 100, 50, 255]);
    const mascara = new Uint8ClampedArray([m, m, m, 255]);
    const saida = new Uint8ClampedArray(4);

    comporPixels(original, mascara, fundo, saida);

    const [r, g, b, a] = saida;
    // sem fundo, só o alfa importa quando ele é 0
    if (esperado[3] === 0) expect(a).toBe(0);
    else expect([r, g, b, a]).toEqual(esperado);
  });

  it('C19: o recorte usa a mesma conta na imagem inteira (Branco, máscara 0 à esquerda e 255 à direita)', () => {
    const original = aberta(4, 2, corSolida([200, 100, 50, 255]));
    const mascara = aberta(4, 2, mascaraFalsa(4, 2, (u) => (u < 0.5 ? 0 : 255)).pixel);
    const recorte = prepararRecorte(original, mascara);
    const saida = new Uint8ClampedArray(4 * 2 * 4);
    comporPixels(recorte.pixels, recorte.mascara, '#FFFFFF', saida);
    expect(Array.from(saida.subarray(0, 4))).toEqual([255, 255, 255, 255]);
    expect(Array.from(saida.subarray(12, 16))).toEqual([200, 100, 50, 255]);
  });

  it.each([
    [6000, 4000, 4096, 2731],
    [4000, 6000, 2731, 4096],
    [3000, 2000, 3000, 2000],
    [4096, 4096, 4096, 4096],
    [4097, 4096, 4096, 4095],
    [600, 600, 600, 600],
  ])('C20: foto original %i × %i → resultado %i × %i', (largura, altura, l, a) => {
    expect(tamanhoDoResultado(largura, altura)).toEqual({ largura: l, altura: a });
  });
});
