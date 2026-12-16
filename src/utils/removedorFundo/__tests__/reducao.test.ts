import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { medidasReduzidas, reduzirFoto } from '../reducao';
import { corSolida, desligarCanvasFalso, ligarCanvasFalso, registro } from '@/test/canvasFalso';

beforeEach(() => ligarCanvasFalso());
afterEach(() => desligarCanvasFalso());

/** Uma foto já aberta, com o tamanho natural dado. */
function foto(largura: number, altura: number) {
  return {
    largura,
    altura,
    fonte: { falsa: { largura, altura, pixel: corSolida([10, 20, 30, 255]) } } as unknown as CanvasImageSource,
  };
}

describe('redução da foto que vai à API', () => {
  it.each([
    [4000, 3000, 1024, 768],
    [800, 600, 800, 600],
    [3000, 4000, 768, 1024],
    [1024, 1024, 1024, 1024],
    [1025, 1025, 1024, 1024],
    [6000, 4000, 1024, 683],
  ])('C6: %i × %i vira %i × %i, e o canvas do JPEG tem essas medidas', async (largura, altura, l, a) => {
    expect(medidasReduzidas(largura, altura, 1024)).toEqual({ largura: l, altura: a });

    const reduzida = await reduzirFoto(foto(largura, altura));
    expect(reduzida).toMatchObject({ largura: l, altura: a });
    expect(registro.codificacoes).toHaveLength(1);
    expect(registro.codificacoes[0]).toMatchObject({ largura: l, altura: a, tipo: 'image/jpeg' });
    // a foto inteira, desenhada no canvas inteiro
    const desenho = registro.codificacoes[0].canvas.getContext('2d') as unknown as {
      desenhos: Array<{ x: number; y: number; largura: number; altura: number }>;
    };
    expect(desenho.desenhos.at(-1)).toMatchObject({ x: 0, y: 0, largura: l, altura: a });
  });

  it.each([
    [[1_000_000], 1, 1_000_000],
    [[2_097_152], 1, 2_097_152],
    [[2_097_153, 1_500_000], 2, 1_500_000],
    [[3_000_000, 2_500_000, 1_800_000], 3, 1_800_000],
  ])(
    'C7: codificações de %j bytes → %i codificação(ões), JPEG final de %i bytes',
    async (tamanhos, codificacoes, final) => {
      registro.tamanhosDosBlobs = [...tamanhos];
      const reduzida = await reduzirFoto(foto(4000, 3000));

      expect(registro.codificacoes).toHaveLength(codificacoes);
      expect(registro.codificacoes.every((c) => c.tipo === 'image/jpeg')).toBe(true);
      // cada recodificação usa qualidade menor que a anterior
      const qualidades = registro.codificacoes.map((c) => c.qualidade ?? 1);
      for (let i = 1; i < qualidades.length; i++) expect(qualidades[i]).toBeLessThan(qualidades[i - 1]);

      expect(reduzida.jpeg.type).toBe('image/jpeg');
      expect(reduzida.jpeg.size).toBe(final);
      expect(reduzida.tamanho).toBe(final);
      expect(reduzida.jpeg).toBe(registro.codificacoes.at(-1)!.blob);
    },
  );
});
