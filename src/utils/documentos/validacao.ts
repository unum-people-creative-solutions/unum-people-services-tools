// As validações que o negócio, o cliente e os itens dividem entre o orçamento e o recibo, com as mensagens
// que vão para a tela (S1 AC 11). Cada função devolve a mensagem, ou `undefined` quando o valor serve.

import { motivoDoNumero } from '../whatsapp';
import type { Desconto } from './calculos';
import { ehDataIso } from './datas';

export const QUANTIDADE_MINIMA = 0.01;
export const QUANTIDADE_MAXIMA = 99999;
/** R$ 9.999.999,99. */
export const VALOR_MAXIMO_EM_CENTAVOS = 999_999_999;
/** O número do documento (orçamento nº, recibo nº) vai de 1 a 999999. */
export const NUMERO_MAXIMO = 999_999;

/** A chave do erro de um campo de item: `itens.0.quantidade`. */
export const chaveDoItem = (indice: number, campo: 'descricao' | 'quantidade' | 'valorCentavos') => `itens.${indice}.${campo}`;

export const MENSAGENS = {
  desconto: 'O desconto passa do subtotal.',
  quantidade: 'Use uma quantidade de 0,01 a 99.999.',
  valor: 'Use um valor até R$ 9.999.999,99.',
  descricao: 'Escreva o que é este item.',
  documento: 'CPF tem 11 números e CNPJ tem 14.',
  email: 'Confira o e-mail.',
  numero: 'Use um número de 1 a 999999.',
  data: 'Escolha a data.',
} as const;

/** CPF (11 dígitos) ou CNPJ (14); vazio vale. Só conta os dígitos, não confere o dígito verificador. */
export function erroDoDocumento(digitos: string): string | undefined {
  return digitos === '' || digitos.length === 11 || digitos.length === 14 ? undefined : MENSAGENS.documento;
}

/** A mensagem do `motivoDoNumero`; vazio vale. */
export function erroDoWhatsapp(digitos: string): string | undefined {
  return digitos === '' ? undefined : (motivoDoNumero(digitos) ?? undefined);
}

/** Pede um `@` com texto dos dois lados e um ponto depois dele; vazio vale. */
export function erroDoEmail(email: string): string | undefined {
  const texto = email.trim();
  return texto === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto) ? undefined : MENSAGENS.email;
}

export function erroDaQuantidade(quantidade: number): string | undefined {
  return quantidade >= QUANTIDADE_MINIMA && quantidade <= QUANTIDADE_MAXIMA ? undefined : MENSAGENS.quantidade;
}

export function erroDoValor(valorCentavos: number): string | undefined {
  return valorCentavos > VALOR_MAXIMO_EM_CENTAVOS ? MENSAGENS.valor : undefined;
}

/** Item com valor e sem descrição; o item sem valor e sem descrição é só uma linha em branco. */
export function erroDaDescricao(descricao: string, valorCentavos: number): string | undefined {
  return valorCentavos > 0 && descricao.trim() === '' ? MENSAGENS.descricao : undefined;
}

/** Em R$, mais que o subtotal; em %, mais que 100. */
export function erroDoDesconto(desconto: Desconto, subtotal: number): string | undefined {
  const passa = desconto.tipo === 'percentual' ? desconto.valor > 100 : desconto.valor > subtotal;
  return passa ? MENSAGENS.desconto : undefined;
}

/**
 * O número do documento: inteiro de 1 a 999999. O campo vazio chega como 0 e é erro: o PDF, a prévia e o
 * resumo nunca saem com "nº 0". A leitura do aparelho usa a mesma regra.
 */
export function erroDoNumero(numero: unknown): string | undefined {
  return typeof numero === 'number' && Number.isInteger(numero) && numero >= 1 && numero <= NUMERO_MAXIMO
    ? undefined
    : MENSAGENS.numero;
}

/** A data do documento, "aaaa-mm-dd" que existe no calendário. Vazia é erro: o PDF e o resumo nunca saem sem a data. */
export function erroDaData(iso: unknown): string | undefined {
  return ehDataIso(iso) ? undefined : MENSAGENS.data;
}
