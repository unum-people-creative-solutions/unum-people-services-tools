import { describe, expect, it } from 'vitest';
import { formatoDoResultado, nomeDoResultado } from '../arquivo';

describe('arquivo baixado (door 1)', () => {
  it.each([
    ['logo', 'transparente', 'image/png', 'png', null],
    ['logo', 'branco', 'image/png', 'png', null],
    ['logo', 'cor', 'image/png', 'png', null],
    ['produto', 'transparente', 'image/png', 'png', null],
    ['produto', 'branco', 'image/jpeg', 'jpg', '#FFFFFF'],
    ['produto', 'cor', 'image/jpeg', 'jpg', '#336699'],
    ['pessoa', 'transparente', 'image/png', 'png', null],
    ['pessoa', 'branco', 'image/jpeg', 'jpg', '#FFFFFF'],
    ['pessoa', 'cor', 'image/jpeg', 'jpg', '#336699'],
    ['outro', 'transparente', 'image/png', 'png', null],
    ['outro', 'branco', 'image/jpeg', 'jpg', '#FFFFFF'],
    ['outro', 'cor', 'image/jpeg', 'jpg', '#336699'],
  ] as const)('C21: tipo %s com fundo %s → %s (.%s), fundo %s', (tipo, fundo, mime, extensao, corDoFundo) => {
    expect(formatoDoResultado(tipo, fundo, '#336699')).toEqual({ mime, extensao, corDoFundo });
  });

  it.each([
    ['vitrine.jpg', 'jpg', 'vitrine-sem-fundo.jpg'],
    ['logo.png', 'png', 'logo-sem-fundo.png'],
    ['foto.final.webp', 'png', 'foto.final-sem-fundo.png'],
    ['minha foto', 'jpg', 'minha foto-sem-fundo.jpg'],
    ['FOTO.JPG', 'png', 'FOTO-sem-fundo.png'],
  ] as const)('C22: %s com .%s → %s', (original, extensao, esperado) => {
    expect(nomeDoResultado(original, extensao)).toBe(esperado);
  });
});
