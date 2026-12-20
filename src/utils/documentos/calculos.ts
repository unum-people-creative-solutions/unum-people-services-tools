// As contas do orçamento, sempre em centavos inteiros (door 2): o `0,1 + 0,2` do número com casas erra o centavo.

export type TipoDeDesconto = 'reais' | 'percentual';

/** `valor` em "reais" é em centavos; em "percentual" é o número digitado (10 = 10%). */
export interface Desconto {
  tipo: TipoDeDesconto;
  valor: number;
}

export interface LinhaParaCalcular {
  quantidade: number;
  valorCentavos: number;
}

export interface Totais {
  subtotal: number;
  desconto: number;
  total: number;
}

/** `round(quantidade × valorCentavos)`: 2,5 × R$ 12,35 dá R$ 30,88. */
export function totalDaLinha(quantidade: number, valorCentavos: number): number {
  return Math.round(quantidade * valorCentavos);
}

/** O desconto em centavos: em "%" `round(subtotal × valor / 100)`, em "R$" o valor digitado. */
export function valorDoDesconto(subtotal: number, desconto: Desconto): number {
  return desconto.tipo === 'percentual' ? Math.round((subtotal * desconto.valor) / 100) : desconto.valor;
}

export function calcularTotais(itens: readonly LinhaParaCalcular[], desconto: Desconto): Totais {
  const subtotal = itens.reduce((soma, item) => soma + totalDaLinha(item.quantidade, item.valorCentavos), 0);
  const descontado = valorDoDesconto(subtotal, desconto);
  // Com o desconto acima do limite o campo mostra o erro; o total nunca aparece negativo.
  return { subtotal, desconto: descontado, total: Math.max(0, subtotal - descontado) };
}
