// O orçamento em andamento, guardado no aparelho na chave `tools-orcamento:v1` (door 2): dinheiro em centavos
// inteiros, `documento` e `telefone` só dígitos. Toda leitura é tolerante: o campo que falta ou tem o tipo
// errado volta ao padrão, e o texto quebrado abre o orçamento vazio.

import type { Desconto } from '../documentos/calculos';
import { apagarTexto, ehObjeto, gravarTexto, lerJson, lerTexto, textoOuVazio } from '../documentos/armazenamento';
import { ehDataIso } from '../documentos/datas';
import { erroDoNumero, NUMERO_MAXIMO } from '../documentos/validacao';
import {
  CLIENTE_VAZIO,
  DESCONTO_VAZIO,
  ITEM_VAZIO,
  lerCliente,
  lerDesconto,
  lerItens,
  type Cliente,
  type Item,
} from '../documentos/partes';

export const CHAVE_DO_ORCAMENTO = 'tools-orcamento:v1';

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

export const DIAS_DE_VALIDADE = [7, 15, 30, 60] as const;
export const VALIDADE_PADRAO = 15;
export const MAXIMO_DO_NUMERO = NUMERO_MAXIMO;

export interface Orcamento {
  numero: number;
  proximoNumero: number;
  /** "aaaa-mm-dd". */
  emissao: string;
  validadeDias: number;
  cliente: Cliente;
  itens: Item[];
  desconto: Desconto;
  formas: FormaDePagamento[];
  condicoes: string;
  prazo: string;
  observacoes: string;
}

/** O orçamento da primeira visita: nº 1, de `hoje`, para 15 dias, pago em Pix, com um item em branco. */
export function orcamentoPadrao(hoje: string): Orcamento {
  return {
    numero: 1,
    proximoNumero: 2,
    emissao: hoje,
    validadeDias: VALIDADE_PADRAO,
    cliente: CLIENTE_VAZIO,
    itens: [ITEM_VAZIO],
    desconto: DESCONTO_VAZIO,
    formas: ['pix'],
    condicoes: '',
    prazo: '',
    observacoes: '',
  };
}

/** A mesma regra do campo (`erroDoNumero`): inteiro de 1 a 999999. */
const numeroValido = (valor: unknown): valor is number => erroDoNumero(valor) === undefined;

function lerFormas(valor: unknown): FormaDePagamento[] {
  if (!Array.isArray(valor)) return ['pix'];
  // Fica o que se conhece, uma vez cada e na ordem em que foi guardado.
  return valor.filter(
    (forma, i): forma is FormaDePagamento => FORMAS_DE_PAGAMENTO.includes(forma) && valor.indexOf(forma) === i,
  );
}

/** O orçamento do texto guardado; `hoje` ("aaaa-mm-dd") entra no lugar de uma data que não serve. */
export function lerOrcamentoDoTexto(texto: string | null, hoje: string): Orcamento {
  const guardado = lerJson(texto);
  if (!ehObjeto(guardado)) return orcamentoPadrao(hoje);

  const numero = numeroValido(guardado.numero) ? guardado.numero : 1;
  return {
    numero,
    proximoNumero: numeroValido(guardado.proximoNumero) ? guardado.proximoNumero : Math.min(numero + 1, MAXIMO_DO_NUMERO),
    emissao: ehDataIso(guardado.emissao) ? guardado.emissao : hoje,
    validadeDias: DIAS_DE_VALIDADE.find((dias) => dias === guardado.validadeDias) ?? VALIDADE_PADRAO,
    cliente: lerCliente(guardado.cliente),
    itens: lerItens(guardado.itens),
    desconto: lerDesconto(guardado.desconto),
    formas: lerFormas(guardado.formas),
    condicoes: textoOuVazio(guardado.condicoes),
    prazo: textoOuVazio(guardado.prazo),
    observacoes: textoOuVazio(guardado.observacoes),
  };
}

export const lerTextoDoOrcamento = () => lerTexto(CHAVE_DO_ORCAMENTO);

/** Grava só os campos do door 2, na ordem dele. */
export function gravarOrcamento(o: Orcamento): void {
  gravarTexto(
    CHAVE_DO_ORCAMENTO,
    JSON.stringify({
      numero: o.numero,
      proximoNumero: o.proximoNumero,
      emissao: o.emissao,
      validadeDias: o.validadeDias,
      cliente: o.cliente,
      itens: o.itens,
      desconto: o.desconto,
      formas: o.formas,
      condicoes: o.condicoes,
      prazo: o.prazo,
      observacoes: o.observacoes,
    }),
  );
}

export const apagarOrcamento = () => apagarTexto(CHAVE_DO_ORCAMENTO);
