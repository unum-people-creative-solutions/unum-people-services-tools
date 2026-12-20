// Datas do orçamento: guardadas como "aaaa-mm-dd" (o formato do `<input type="date">`), mostradas como
// "dd/mm/aaaa". As contas são em dias de calendário, em UTC, para o horário de verão não mexer no dia.

const PADRAO = /^(\d{4})-(\d{2})-(\d{2})$/;

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** Ano, mês e dia de uma data "aaaa-mm-dd" que existe no calendário; `null` para o resto ("2026-02-30"). */
function partesDaData(texto: string): { ano: number; mes: number; dia: number } | null {
  const achou = PADRAO.exec(texto);
  if (!achou) return null;
  const [ano, mes, dia] = [Number(achou[1]), Number(achou[2]), Number(achou[3])];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  const confere = data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
  return confere ? { ano, mes, dia } : null;
}

export const ehDataIso = (texto: unknown): texto is string => typeof texto === 'string' && partesDaData(texto) !== null;

/** O dia de hoje no relógio do aparelho, "aaaa-mm-dd". */
export function hojeEmIso(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;
}

/** "03/01/2027" para "2027-01-03"; vazio quando não é uma data. */
export function formatarData(iso: string): string {
  const partes = partesDaData(iso);
  return partes ? `${doisDigitos(partes.dia)}/${doisDigitos(partes.mes)}/${partes.ano}` : '';
}

/** O último dia de validade, "dd/mm/aaaa": a data do orçamento mais os dias escolhidos. */
export function dataDeValidade(emissao: string, dias: number): string {
  const partes = partesDaData(emissao);
  if (!partes) return '';
  const data = new Date(Date.UTC(partes.ano, partes.mes - 1, partes.dia + dias));
  return `${doisDigitos(data.getUTCDate())}/${doisDigitos(data.getUTCMonth() + 1)}/${data.getUTCFullYear()}`;
}
