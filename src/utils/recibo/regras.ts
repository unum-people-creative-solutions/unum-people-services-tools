// As regras do recibo que a tela usa: o que está errado, o número seguinte e o "Novo recibo".

import type { Negocio } from '../documentos/negocio';
import { CLIENTE_VAZIO } from '../documentos/partes';
import {
  erroDaData,
  erroDoDocumento,
  erroDoEmail,
  erroDoNumero,
  erroDoValor,
  erroDoWhatsapp,
  NUMERO_MAXIMO,
} from '../documentos/validacao';
import type { Recibo } from './armazenamento';

/** Quem tem erro, pela chave do campo: `negocio.email`, `pagador.documento`, `valor`, `numero`... */
export type Erros = Record<string, string>;

/** Todos os erros do negócio e do recibo, uma mensagem por campo. */
export function errosDoRecibo(negocio: Negocio, recibo: Recibo): Erros {
  const erros: Erros = {};
  const anotar = (chave: string, mensagem: string | undefined) => {
    if (mensagem) erros[chave] = mensagem;
  };

  anotar('negocio.documento', erroDoDocumento(negocio.documento));
  anotar('negocio.telefone', erroDoWhatsapp(negocio.telefone));
  anotar('negocio.email', erroDoEmail(negocio.email));
  anotar('pagador.documento', erroDoDocumento(recibo.pagador.documento));
  anotar('pagador.telefone', erroDoWhatsapp(recibo.pagador.telefone));
  anotar('valor', erroDoValor(recibo.valorCentavos));
  anotar('numero', erroDoNumero(recibo.numero));
  anotar('data', erroDaData(recibo.data));
  return erros;
}

/** Troca o número à mão: o seguinte passa a ser o número mais 1 (até o limite). Número vazio (0) não mexe no seguinte. */
export function trocarNumero(recibo: Recibo, numero: number): Recibo {
  return {
    ...recibo,
    numero,
    proximoNumero: numero >= 1 ? Math.min(numero + 1, NUMERO_MAXIMO) : recibo.proximoNumero,
  };
}

/**
 * "Novo recibo": limpa quem pagou, o valor, "Referente a" e as observações; mantém a forma de pagamento, a
 * cidade e o nome de quem assina; põe a data de hoje e o número em `proximoNumero`, que anda um.
 */
export function novoRecibo(atual: Recibo, hoje: string): Recibo {
  return {
    ...atual,
    numero: atual.proximoNumero,
    proximoNumero: Math.min(atual.proximoNumero + 1, NUMERO_MAXIMO),
    data: hoje,
    pagador: CLIENTE_VAZIO,
    valorCentavos: 0,
    referente: '',
    observacoes: '',
  };
}
