// O recibo em andamento, guardado no aparelho na chave `tools-recibo:v1` (door 2): dinheiro em centavos inteiros,
// `documento` e `telefone` só dígitos, `forma` um id. O negócio fica em `tools-negocio:v1` (a chave da base) e a
// assinatura desenhada nunca é gravada. Toda leitura é tolerante: o campo que falta ou tem o tipo errado volta ao
// padrão, e o texto quebrado abre o recibo vazio.

import { apagarTexto, ehObjeto, gravarTexto, lerJson, lerTexto, textoOuVazio } from '../documentos/armazenamento';
import { digitosDoDocumento, digitosDoTelefone } from '../documentos/campos';
import { ehDataIso } from '../documentos/datas';
import { CLIENTE_VAZIO, type Cliente } from '../documentos/partes';
import { erroDoNumero, NUMERO_MAXIMO, VALOR_MAXIMO_EM_CENTAVOS } from '../documentos/validacao';
import { FORMAS_DE_PAGAMENTO, type FormaDePagamento } from '../orcamento/armazenamento';

export const CHAVE_DO_RECIBO = 'tools-recibo:v1';

export const LIMITES_DO_RECIBO = {
  nome: 80,
  endereco: 150,
  referente: 200,
  cidade: 60,
  observacoes: 300,
  assinante: 80,
} as const;

export interface Recibo {
  numero: number;
  proximoNumero: number;
  /** "aaaa-mm-dd": o dia do pagamento. */
  data: string;
  /** Quem pagou: a forma do cliente da base. */
  pagador: Cliente;
  valorCentavos: number;
  referente: string;
  forma: FormaDePagamento;
  cidade: string;
  observacoes: string;
  /** O nome de quem assina; vazio, o recibo sai com o nome do negócio. */
  assinante: string;
}

/** O recibo da primeira visita: nº 1, de `hoje`, sem valor, pago em Pix. */
export function reciboPadrao(hoje: string): Recibo {
  return {
    numero: 1,
    proximoNumero: 2,
    data: hoje,
    pagador: CLIENTE_VAZIO,
    valorCentavos: 0,
    referente: '',
    forma: 'pix',
    cidade: '',
    observacoes: '',
    assinante: '',
  };
}

/** O texto até `maximo` caracteres, sem partir um emoji ao meio. */
export function cortar(texto: string, maximo: number): string {
  const corte = texto.slice(0, maximo);
  return /[\ud800-\udbff]$/.test(corte) ? corte.slice(0, -1) : corte;
}

const textoAte = (valor: unknown, maximo: number) => cortar(textoOuVazio(valor), maximo);

function lerPagador(valor: unknown): Cliente {
  if (!ehObjeto(valor)) return CLIENTE_VAZIO;
  return {
    nome: textoAte(valor.nome, LIMITES_DO_RECIBO.nome),
    telefone: digitosDoTelefone(textoOuVazio(valor.telefone)),
    documento: digitosDoDocumento(textoOuVazio(valor.documento)),
    endereco: textoAte(valor.endereco, LIMITES_DO_RECIBO.endereco),
  };
}

const numeroValido = (valor: unknown): valor is number => erroDoNumero(valor) === undefined;

function lerValor(valor: unknown): number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0 && valor <= VALOR_MAXIMO_EM_CENTAVOS ? valor : 0;
}

const lerForma = (valor: unknown): FormaDePagamento =>
  FORMAS_DE_PAGAMENTO.find((forma) => forma === valor) ?? 'pix';

/** O recibo do texto guardado; `hoje` ("aaaa-mm-dd") entra no lugar de uma data que não serve. */
export function lerReciboDoTexto(texto: string | null, hoje: string): Recibo {
  const guardado = lerJson(texto);
  if (!ehObjeto(guardado)) return reciboPadrao(hoje);

  const numero = numeroValido(guardado.numero) ? guardado.numero : 1;
  const seguinte = Math.min(numero + 1, NUMERO_MAXIMO);
  return {
    numero,
    // O seguinte nunca fica abaixo do número + 1 (no teto, fica no teto).
    proximoNumero: numeroValido(guardado.proximoNumero) && guardado.proximoNumero >= seguinte ? guardado.proximoNumero : seguinte,
    data: ehDataIso(guardado.data) ? guardado.data : hoje,
    pagador: lerPagador(guardado.pagador),
    valorCentavos: lerValor(guardado.valorCentavos),
    referente: textoAte(guardado.referente, LIMITES_DO_RECIBO.referente),
    forma: lerForma(guardado.forma),
    cidade: textoAte(guardado.cidade, LIMITES_DO_RECIBO.cidade),
    observacoes: textoAte(guardado.observacoes, LIMITES_DO_RECIBO.observacoes),
    assinante: textoAte(guardado.assinante, LIMITES_DO_RECIBO.assinante),
  };
}

export const lerTextoDoRecibo = () => lerTexto(CHAVE_DO_RECIBO);

/** Grava só os campos do door 2, na ordem dele. */
export function gravarRecibo(r: Recibo): void {
  gravarTexto(
    CHAVE_DO_RECIBO,
    JSON.stringify({
      numero: r.numero,
      proximoNumero: r.proximoNumero,
      data: r.data,
      pagador: {
        nome: r.pagador.nome,
        telefone: r.pagador.telefone,
        documento: r.pagador.documento,
        endereco: r.pagador.endereco,
      },
      valorCentavos: r.valorCentavos,
      referente: r.referente,
      forma: r.forma,
      cidade: r.cidade,
      observacoes: r.observacoes,
      assinante: r.assinante,
    }),
  );
}

export const apagarRecibo = () => apagarTexto(CHAVE_DO_RECIBO);
