// As regras do orçamento que a tela usa: o que está errado, o número seguinte e o "Novo orçamento".

import { calcularTotais } from '../documentos/calculos';
import type { Negocio } from '../documentos/negocio';
import { CLIENTE_VAZIO, DESCONTO_VAZIO, ITEM_VAZIO } from '../documentos/partes';
import {
  erroDaData,
  erroDaDescricao,
  erroDaQuantidade,
  erroDoDesconto,
  erroDoDocumento,
  erroDoEmail,
  erroDoNumero,
  erroDoValor,
  erroDoWhatsapp,
  chaveDoItem,
} from '../documentos/validacao';
import { MAXIMO_DO_NUMERO, type Orcamento } from './armazenamento';

/** Quem tem erro, pela chave do campo: `negocio.email`, `cliente.documento`, `itens.0.quantidade`, `desconto`... */
export type Erros = Record<string, string>;

/**
 * Todos os erros do negócio e do orçamento, uma mensagem por campo: os da S1-11 e os do número e da data
 * (S1 AC 12), que o PDF e o resumo imprimem e por isso também tiram o pronto.
 */
export function errosDoOrcamento(negocio: Negocio, orcamento: Orcamento): Erros {
  const erros: Erros = {};
  const anotar = (chave: string, mensagem: string | undefined) => {
    if (mensagem) erros[chave] = mensagem;
  };

  anotar('negocio.documento', erroDoDocumento(negocio.documento));
  anotar('negocio.telefone', erroDoWhatsapp(negocio.telefone));
  anotar('negocio.email', erroDoEmail(negocio.email));
  anotar('cliente.documento', erroDoDocumento(orcamento.cliente.documento));
  anotar('cliente.telefone', erroDoWhatsapp(orcamento.cliente.telefone));
  anotar('numero', erroDoNumero(orcamento.numero));
  anotar('emissao', erroDaData(orcamento.emissao));
  orcamento.itens.forEach((item, i) => {
    anotar(chaveDoItem(i, 'descricao'), erroDaDescricao(item.descricao, item.valorCentavos));
    anotar(chaveDoItem(i, 'quantidade'), erroDaQuantidade(item.quantidade));
    anotar(chaveDoItem(i, 'valorCentavos'), erroDoValor(item.valorCentavos));
  });
  anotar('desconto', erroDoDesconto(orcamento.desconto, calcularTotais(orcamento.itens, DESCONTO_VAZIO).subtotal));
  return erros;
}

/** Troca o número à mão: o seguinte passa a ser o número mais 1 (até o limite). Número vazio (0) não mexe no seguinte. */
export function trocarNumero(orcamento: Orcamento, numero: number): Orcamento {
  return {
    ...orcamento,
    numero,
    proximoNumero: numero >= 1 ? Math.min(numero + 1, MAXIMO_DO_NUMERO) : orcamento.proximoNumero,
  };
}

/**
 * "Novo orçamento": limpa o cliente, os itens, o desconto, as condições, o prazo e as observações; mantém as
 * formas de pagamento e a validade; põe a data de hoje e o número em `proximoNumero`, que anda um.
 */
export function novoOrcamento(atual: Orcamento, hoje: string): Orcamento {
  return {
    ...atual,
    numero: atual.proximoNumero,
    proximoNumero: Math.min(atual.proximoNumero + 1, MAXIMO_DO_NUMERO),
    emissao: hoje,
    cliente: CLIENTE_VAZIO,
    itens: [ITEM_VAZIO],
    desconto: DESCONTO_VAZIO,
    condicoes: '',
    prazo: '',
    observacoes: '',
  };
}
