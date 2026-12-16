import { describe, expect, it } from 'vitest';
import { desafioS256, gerarState, gerarVerificador } from '../pkce';

describe('desafioS256', () => {
  it('o vetor do RFC 7636', async () => {
    expect(await desafioS256('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
});

describe('gerarVerificador e gerarState', () => {
  it('de 43 a 128 caracteres do alfabeto do RFC e sempre diferentes', () => {
    const alfabeto = /^[A-Za-z0-9\-._~]+$/;
    for (const gerar of [gerarVerificador, gerarState]) {
      const vistos = new Set<string>();
      for (let i = 0; i < 20; i++) {
        const valor = gerar();
        expect(valor.length).toBeGreaterThanOrEqual(43);
        expect(valor.length).toBeLessThanOrEqual(128);
        expect(valor).toMatch(alfabeto);
        vistos.add(valor);
      }
      expect(vistos.size).toBe(20);
    }
  });
});
