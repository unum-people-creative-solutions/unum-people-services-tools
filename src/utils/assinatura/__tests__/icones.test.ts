import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { CORES_DA_ASSINATURA } from '../cores';
import { lerPng, tamanhoDoPng } from '../../../test/png';

const PASTA = path.resolve(__dirname, '../../../../public/assinatura/v1');
const REDES = ['whatsapp', 'instagram', 'facebook', 'linkedin', 'tiktok', 'youtube'];
const ARQUIVOS = CORES_DA_ASSINATURA.flatMap((cor) =>
  REDES.map((rede) => ({ arquivo: `${rede}-${cor.hex.slice(1).toLowerCase()}.png`, cor: cor.hex, nome: cor.nome })),
);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe('Os ícones das redes em public/assinatura/v1 (door 3)', () => {
  it('[C55] a pasta tem exatamente os 72 PNG de 6 redes × 12 cores', () => {
    expect(ARQUIVOS).toHaveLength(72);
    expect(readdirSync(PASTA).sort()).toEqual(ARQUIVOS.map((a) => a.arquivo).sort());
  });

  it.each(ARQUIVOS)('[C55] $arquivo tem 40 × 40 px', ({ arquivo }) => {
    expect(tamanhoDoPng(readFileSync(path.join(PASTA, arquivo)))).toEqual({ largura: 40, altura: 40 });
  });

  it.each(ARQUIVOS)('[C56] $arquivo: canto transparente, círculo na cor $nome e símbolo branco no miolo', ({ arquivo, cor }) => {
    const png = lerPng(readFileSync(path.join(PASTA, arquivo)));
    expect(png.pixel(0, 0)[3]).toBe(0);
    expect(png.pixel(39, 39)[3]).toBe(0);
    expect(png.pixel(3, 20)).toEqual([...rgb(cor), 255]);
    expect(png.pixel(36, 20)).toEqual([...rgb(cor), 255]);

    let brancos = 0;
    for (let y = 10; y < 30; y++) {
      for (let x = 10; x < 30; x++) {
        const [r, g, b, a] = png.pixel(x, y);
        if (r === 255 && g === 255 && b === 255 && a === 255) brancos++;
      }
    }
    expect(brancos).toBeGreaterThanOrEqual(40);
  });
});
