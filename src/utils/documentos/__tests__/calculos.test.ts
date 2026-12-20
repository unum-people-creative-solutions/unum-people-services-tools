import { describe, expect, it } from 'vitest';
import { calcularTotais, totalDaLinha } from '../calculos';

// Dinheiro em centavos inteiros: R$ 389,90 = 38990.

describe('orcamento: total da linha e subtotal (S1 AC 9)', () => {
  it('[C18] 2 × R$ 150,00 e 1 × R$ 89,90 somam R$ 389,90', () => {
    expect(totalDaLinha(2, 15000)).toBe(30000);
    expect(totalDaLinha(1, 8990)).toBe(8990);
    const { subtotal } = calcularTotais(
      [
        { quantidade: 2, valorCentavos: 15000 },
        { quantidade: 1, valorCentavos: 8990 },
      ],
      { tipo: 'reais', valor: 0 },
    );
    expect(subtotal).toBe(38990);
  });

  it('[C18] 3 × R$ 33,33 dá R$ 99,99', () => {
    expect(totalDaLinha(3, 3333)).toBe(9999);
  });

  it('[C18] 2,5 × R$ 12,35 dá R$ 30,88 (3087,5 arredonda para cima)', () => {
    expect(totalDaLinha(2.5, 1235)).toBe(3088);
  });

  it('[C18] sem itens o subtotal é 0', () => {
    expect(calcularTotais([], { tipo: 'reais', valor: 0 }).subtotal).toBe(0);
  });
});

describe('orcamento: desconto e total (S1 AC 10)', () => {
  const itens = (centavos: number) => [{ quantidade: 1, valorCentavos: centavos }];

  it('[C19] 10% sobre R$ 389,90 dá desconto de R$ 38,99 e total de R$ 350,91', () => {
    expect(calcularTotais(itens(38990), { tipo: 'percentual', valor: 10 })).toEqual({
      subtotal: 38990,
      desconto: 3899,
      total: 35091,
    });
  });

  it('[C19] 15% sobre R$ 99,99 dá R$ 15,00 (1499,85 arredonda para cima) e total de R$ 84,99', () => {
    expect(calcularTotais(itens(9999), { tipo: 'percentual', valor: 15 })).toEqual({
      subtotal: 9999,
      desconto: 1500,
      total: 8499,
    });
  });

  it('[C19] em R$, o desconto é o valor digitado: R$ 10,00 sobre R$ 389,90 dá total de R$ 379,90', () => {
    expect(calcularTotais(itens(38990), { tipo: 'reais', valor: 1000 })).toEqual({
      subtotal: 38990,
      desconto: 1000,
      total: 37990,
    });
  });

  it('[C19] sem desconto o total é o subtotal', () => {
    expect(calcularTotais(itens(38990), { tipo: 'percentual', valor: 0 }).total).toBe(38990);
  });
});
