// As formas de pagamento que o orçamento e o recibo oferecem: a lista, o tipo e como cada uma aparece no formulário e
// no PDF. Fica na base comum porque as duas ferramentas leem a mesma lista.

export const FORMAS_DE_PAGAMENTO = ['pix', 'dinheiro', 'credito', 'debito', 'boleto', 'transferencia'] as const;
export type FormaDePagamento = (typeof FORMAS_DE_PAGAMENTO)[number];

/** Como cada forma aparece no formulário e no PDF. */
export const ROTULOS_DAS_FORMAS: Record<FormaDePagamento, string> = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
  boleto: 'Boleto',
  transferencia: 'Transferência',
};
