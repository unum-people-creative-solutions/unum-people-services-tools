import { describe, expect, it } from 'vitest';
import { valorPorExtenso } from '../extenso';

// Os exemplos vêm do plano (S1 AC 5), em centavos inteiros.
const EXEMPLOS: [string, number, string][] = [
  ['R$ 0,01', 1, 'um centavo'],
  ['R$ 0,50', 50, 'cinquenta centavos'],
  ['R$ 1,00', 100, 'um real'],
  ['R$ 1,01', 101, 'um real e um centavo'],
  ['R$ 14,00', 1400, 'quatorze reais'],
  ['R$ 100,00', 10000, 'cem reais'],
  ['R$ 101,00', 10100, 'cento e um reais'],
  ['R$ 350,91', 35091, 'trezentos e cinquenta reais e noventa e um centavos'],
  ['R$ 1.000,00', 100000, 'mil reais'],
  ['R$ 1.001,00', 100100, 'mil e um reais'],
  ['R$ 1.100,00', 110000, 'mil e cem reais'],
  ['R$ 1.250,50', 125050, 'mil duzentos e cinquenta reais e cinquenta centavos'],
  ['R$ 21.000,00', 2100000, 'vinte e um mil reais'],
  ['R$ 1.000.000,00', 100000000, 'um milhão de reais'],
  ['R$ 1.000.000,50', 100000050, 'um milhão de reais e cinquenta centavos'],
  ['R$ 1.200.300,00', 120030000, 'um milhão duzentos mil e trezentos reais'],
  ['R$ 2.001.000,00', 200100000, 'dois milhões e mil reais'],
  ['R$ 2.500.000,00', 250000000, 'dois milhões e quinhentos mil reais'],
  [
    'R$ 9.999.999,99',
    999999999,
    'nove milhões novecentos e noventa e nove mil novecentos e noventa e nove reais e noventa e nove centavos',
  ],
];

describe('recibo: o valor por extenso', () => {
  it.each(EXEMPLOS)('[C18] %s dá "%s"', (_valor, centavos, extenso) => {
    expect(valorPorExtenso(centavos)).toBe(extenso);
  });

  const PALAVRAS_DE_1_A_19 = [
    'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze',
    'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove',
  ];
  const DEZENAS = ['vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const CENTENAS = [
    'cem', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos',
  ];
  const BASE: [number, string][] = [
    ...PALAVRAS_DE_1_A_19.map((palavra, i): [number, string] => [i + 1, palavra]),
    ...DEZENAS.map((palavra, i): [number, string] => [(i + 2) * 10, palavra]),
    ...CENTENAS.map((palavra, i): [number, string] => [(i + 1) * 100, palavra]),
  ];

  it('[C19] a tabela tem os 36 valores', () => {
    expect(BASE).toHaveLength(36);
  });

  it.each(BASE)('[C19] R$ %i,00 dá a palavra "%s" seguida de "reais" (ou "real" no 1)', (reais, palavra) => {
    expect(valorPorExtenso(reais * 100)).toBe(reais === 1 ? 'um real' : `${palavra} reais`);
  });

  const DERIVADOS: [string, number, string][] = [
    ['R$ 10,00', 1000, 'dez reais'],
    ['R$ 21,00', 2100, 'vinte e um reais'],
    ['R$ 999,00', 99900, 'novecentos e noventa e nove reais'],
    ['R$ 0,99', 99, 'noventa e nove centavos'],
    ['R$ 100.000,00', 10000000, 'cem mil reais'],
    ['R$ 101.000,00', 10100000, 'cento e um mil reais'],
    ['R$ 1.000.001,00', 100000100, 'um milhão e um reais'],
    ['R$ 1.000.000,01', 100000001, 'um milhão de reais e um centavo'],
    ['R$ 1.100.000,00', 110000000, 'um milhão e cem mil reais'],
    ['R$ 2.000.000,00', 200000000, 'dois milhões de reais'],
    ['R$ 200.000,00', 20000000, 'duzentos mil reais'],
    ['R$ 1.021.000,00', 102100000, 'um milhão vinte e um mil reais'],
  ];

  it.each(DERIVADOS)('[C20] %s dá "%s"', (_valor, centavos, extenso) => {
    expect(valorPorExtenso(centavos)).toBe(extenso);
  });
});
