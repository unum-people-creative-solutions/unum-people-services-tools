// O valor por extenso do recibo (S1 AC 5): de R$ 0,01 a R$ 9.999.999,99, em reais e centavos. E a data por
// extenso do local e data (S2 AC 5). Funções puras.

import { ehDataIso } from '../documentos/datas';
import { VALOR_MAXIMO_EM_CENTAVOS } from '../documentos/validacao';

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** "19 de dezembro de 2026" para "2026-12-19", com "1º" no primeiro dia; vazio quando não é uma data. */
export function dataPorExtenso(iso: string): string {
  if (!ehDataIso(iso)) return '';
  const [ano, mes, dia] = iso.split('-').map(Number);
  return `${dia === 1 ? '1º' : dia} de ${MESES[mes - 1]} de ${ano}`;
}

const DE_1_A_19 = [
  '', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze',
  'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove',
];
const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CENTENAS = [
  '', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos',
];

/** De 1 a 999: "e" entre centenas, dezenas e unidades, e "cem" só para o 100 redondo. */
function ate999(n: number): string {
  if (n === 100) return 'cem';
  const centena = Math.floor(n / 100);
  const resto = n % 100;
  const partes: string[] = [];
  if (centena > 0) partes.push(CENTENAS[centena]);
  if (resto > 0 && resto < 20) partes.push(DE_1_A_19[resto]);
  else if (resto >= 20) partes.push(DEZENAS[Math.floor(resto / 10)] + (resto % 10 > 0 ? ` e ${DE_1_A_19[resto % 10]}` : ''));
  return partes.join(' e ');
}

interface Grupo {
  valor: number;
  texto: string;
  /** Os milhares: a única posição em que um grupo composto de 21 a 99 dispensa o "e" antes dele. */
  deMil: boolean;
}

/**
 * Um número de 1 a 999.999.999 por extenso: os grupos de milhão, mil e unidade, separados por espaço, com "e"
 * antes do último grupo quando ele é menor que 100 ou centena redonda ("mil e um", "dois milhões e quinhentos
 * mil"). Um grupo de milhares composto de 21 a 99 depois de milhões não leva o "e" ("um milhão vinte e um mil",
 * como o C20): o "e" dele já está dentro do próprio grupo.
 */
function numeroPorExtenso(n: number): string {
  const milhoes = Math.floor(n / 1_000_000);
  const milhares = Math.floor(n / 1000) % 1000;
  const unidades = n % 1000;

  const grupos: Grupo[] = [];
  if (milhoes > 0) grupos.push({ valor: milhoes, texto: milhoes === 1 ? 'um milhão' : `${ate999(milhoes)} milhões`, deMil: false });
  if (milhares > 0) grupos.push({ valor: milhares, texto: milhares === 1 ? 'mil' : `${ate999(milhares)} mil`, deMil: true });
  if (unidades > 0) grupos.push({ valor: unidades, texto: ate999(unidades), deMil: false });

  const ultimo = grupos[grupos.length - 1];
  const composto = ultimo.valor > 20 && ultimo.valor < 100 && ultimo.valor % 10 !== 0;
  const comE = ultimo.valor < 100 || ultimo.valor % 100 === 0;
  const semE = ultimo.deMil && composto;
  return grupos.reduce((texto, grupo, i) => {
    if (i === 0) return grupo.texto;
    return `${texto}${grupo === ultimo && comE && !semE ? ' e ' : ' '}${grupo.texto}`;
  }, '');
}

/**
 * O valor, em centavos inteiros, por extenso: "trezentos e cinquenta reais e noventa e um centavos". Vazio para
 * zero e para o que passa de R$ 9.999.999,99. "de reais" só com milhões redondos; "real" e "centavo" no singular.
 */
export function valorPorExtenso(centavos: number): string {
  if (!Number.isInteger(centavos) || centavos <= 0 || centavos > VALOR_MAXIMO_EM_CENTAVOS) return '';
  const reais = Math.floor(centavos / 100);
  const cents = centavos % 100;

  const partes: string[] = [];
  if (reais > 0) {
    const redondo = reais >= 1_000_000 && reais % 1_000_000 === 0;
    partes.push(reais === 1 ? 'um real' : `${numeroPorExtenso(reais)} ${redondo ? 'de reais' : 'reais'}`);
  }
  if (cents > 0) partes.push(cents === 1 ? 'um centavo' : `${numeroPorExtenso(cents)} centavos`);
  return partes.join(' e ');
}
