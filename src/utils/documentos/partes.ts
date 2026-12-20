// As partes que o orçamento e o recibo dividem (door 5): o cliente, o item e o desconto, com a leitura
// tolerante de cada um (door 2: o campo que falta ou tem o tipo errado volta ao padrão).

import { ehObjeto, textoOuVazio } from './armazenamento';
import type { Desconto } from './calculos';

export const MAXIMO_DE_ITENS = 50;

export interface Item {
  descricao: string;
  quantidade: number;
  valorCentavos: number;
}

/** `documento` e `telefone` guardam só dígitos. */
export interface Cliente {
  nome: string;
  telefone: string;
  documento: string;
  endereco: string;
}

export const ITEM_VAZIO: Item = { descricao: '', quantidade: 1, valorCentavos: 0 };
export const CLIENTE_VAZIO: Cliente = { nome: '', telefone: '', documento: '', endereco: '' };
export const DESCONTO_VAZIO: Desconto = { tipo: 'reais', valor: 0 };

export function lerItem(valor: unknown): Item {
  if (!ehObjeto(valor)) return ITEM_VAZIO;
  const { quantidade, valorCentavos } = valor;
  return {
    descricao: textoOuVazio(valor.descricao),
    quantidade: typeof quantidade === 'number' && Number.isFinite(quantidade) && quantidade > 0 ? quantidade : 1,
    valorCentavos:
      typeof valorCentavos === 'number' && Number.isSafeInteger(valorCentavos) && valorCentavos >= 0 ? valorCentavos : 0,
  };
}

/** Os itens guardados, até `MAXIMO_DE_ITENS`; sem nenhum aproveitável, um item em branco. */
export function lerItens(valor: unknown): Item[] {
  const itens = Array.isArray(valor) ? valor.slice(0, MAXIMO_DE_ITENS).map(lerItem) : [];
  return itens.length > 0 ? itens : [ITEM_VAZIO];
}

export function lerCliente(valor: unknown): Cliente {
  if (!ehObjeto(valor)) return CLIENTE_VAZIO;
  return {
    nome: textoOuVazio(valor.nome),
    telefone: textoOuVazio(valor.telefone),
    documento: textoOuVazio(valor.documento),
    endereco: textoOuVazio(valor.endereco),
  };
}

/** O desconto guardado: em "reais" o valor são centavos inteiros; em "percentual", um número. Tipo desconhecido: R$ 0. */
export function lerDesconto(valor: unknown): Desconto {
  if (!ehObjeto(valor)) return DESCONTO_VAZIO;
  const { tipo, valor: quanto } = valor;
  if (tipo === 'reais') {
    return { tipo, valor: typeof quanto === 'number' && Number.isSafeInteger(quanto) && quanto >= 0 ? quanto : 0 };
  }
  if (tipo === 'percentual') {
    return { tipo, valor: typeof quanto === 'number' && Number.isFinite(quanto) && quanto >= 0 ? quanto : 0 };
  }
  return DESCONTO_VAZIO;
}
