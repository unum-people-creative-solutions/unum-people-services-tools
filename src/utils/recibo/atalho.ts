// O atalho do último orçamento (S3 AC 4 e 5): o cliente, o total e o que foi feito viram o começo do recibo.
// A chave `tools-orcamento:v1` só é lida aqui, nunca escrita.

import { calcularTotais, totalDaLinha } from '../documentos/calculos';
import type { Cliente } from '../documentos/partes';
import { lerOrcamentoDoTexto } from '../orcamento/armazenamento';
import { cortar, LIMITES_DO_RECIBO } from './armazenamento';

export interface AtalhoDoOrcamento {
  numero: number;
  pagador: Cliente;
  valorCentavos: number;
  /** "Referente a" já pronto, com no máximo 200 caracteres. */
  referente: string;
}

// A data não entra na conta: o orçamento lido só serve para o cliente, os itens e o total.
const DATA_QUALQUER = '2000-01-01';

/** O fim do "Referente a": " (orçamento nº 12)". */
const fimDoReferente = (numero: number) => ` (orçamento nº ${numero})`;

/** As descrições dos itens com total maior que 0, separadas por "; ", cortadas em "…" para caber em 200 com o fim. */
function referenteDoOrcamento(descricoes: readonly string[], numero: number): string {
  const fim = fimDoReferente(numero);
  const juntas = descricoes.join('; ');
  const limite = LIMITES_DO_RECIBO.referente;
  // Sem nenhuma descrição, sobra só o número do orçamento.
  if (juntas === '') return `Orçamento nº ${numero}`;
  if (juntas.length + fim.length <= limite) return juntas + fim;
  return `${cortar(juntas, limite - fim.length - 1)}…${fim}`;
}

/** O atalho do texto guardado; `null` se não há cliente com nome ou se o total não passa de 0. */
export function lerAtalhoDoOrcamento(texto: string | null): AtalhoDoOrcamento | null {
  if (texto === null) return null;
  const orcamento = lerOrcamentoDoTexto(texto, DATA_QUALQUER);
  if (orcamento.cliente.nome.trim() === '') return null;
  const { total } = calcularTotais(orcamento.itens, orcamento.desconto);
  if (total <= 0) return null;

  const descricoes = orcamento.itens
    .filter((item) => totalDaLinha(item.quantidade, item.valorCentavos) > 0 && item.descricao.trim() !== '')
    .map((item) => item.descricao.trim());
  return {
    numero: orcamento.numero,
    pagador: orcamento.cliente,
    valorCentavos: total,
    referente: referenteDoOrcamento(descricoes, orcamento.numero),
  };
}
