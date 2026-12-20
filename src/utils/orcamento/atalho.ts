// O atalho do "Quanto cobrar" (S3 AC 4 e 5): o serviço e o preço que a pessoa calculou lá viram um item do
// orçamento. A chave `pricing_data` só é lida aqui, nunca escrita.

import { ehObjeto, lerTexto } from '../documentos/armazenamento';
import { MAXIMO_DE_ITENS, type Item } from '../documentos/partes';

const LIMITE_DA_DESCRICAO = 200;
export const CHAVE_DOS_PRECOS = 'pricing_data';

export interface AtalhoDoPreco {
  nome: string;
  precoCentavos: number;
}

export const lerTextoDosPrecos = () => lerTexto(CHAVE_DOS_PRECOS);

/** O serviço e o preço desejado do "Quanto cobrar"; `null` se não há nome com texto e preço maior que 0. */
export function lerAtalhoDoPreco(texto: string | null): AtalhoDoPreco | null {
  if (texto === null) return null;
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!ehObjeto(dados) || !ehObjeto(dados.servico)) return null;
  const { nome, precoDesejado } = dados.servico;
  if (typeof nome !== 'string' || nome.trim() === '') return null;
  if (typeof precoDesejado !== 'number' || !Number.isFinite(precoDesejado)) return null;
  const precoCentavos = Math.round(precoDesejado * 100);
  if (precoCentavos <= 0 || !Number.isSafeInteger(precoCentavos)) return null;
  return { nome: nome.trim().slice(0, LIMITE_DA_DESCRICAO), precoCentavos };
}

const emBranco = (item: Item | undefined) => !!item && item.descricao.trim() === '' && item.valorCentavos === 0;

/** Com 50 itens e nenhum em branco no começo, não há onde pôr o item do atalho. */
export const cabeOAtalho = (itens: readonly Item[]) => itens.length < MAXIMO_DE_ITENS || emBranco(itens[0]);

/** O item do atalho: no lugar do primeiro item, se ele está em branco, ou no fim da lista. */
export function comOAtalho(itens: readonly Item[], atalho: AtalhoDoPreco): Item[] {
  const item: Item = { descricao: atalho.nome, quantidade: 1, valorCentavos: atalho.precoCentavos };
  return emBranco(itens[0]) ? [item, ...itens.slice(1)] : [...itens, item];
}
