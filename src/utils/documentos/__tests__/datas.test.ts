import { describe, expect, it } from 'vitest';
import { dataDeValidade } from '../datas';

describe('orcamento: data de validade (S1 AC 13)', () => {
  it.each([
    ['2026-12-19', 15, '03/01/2027'],
    ['2027-01-31', 30, '02/03/2027'],
    ['2026-12-19', 7, '26/12/2026'],
    ['2026-12-19', 60, '17/02/2027'],
    ['2028-02-20', 15, '06/03/2028'],
  ])('[C33] %s com %i dias vale até %s', (emissao, dias, esperado) => {
    expect(dataDeValidade(emissao, dias)).toBe(esperado);
  });
});
