'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Botao } from '../ui/Botao';
import { Campo } from '../ui/Campo';
import { CampoDoDocumento } from './CampoDoDocumento';
import { EscolhaUnica } from './Escolhas';
import { totalDaLinha, type Desconto, type TipoDeDesconto, type Totais } from '../../utils/documentos/calculos';
import { formatarReais } from '../../utils/numeros';
import { MAXIMO_DE_ITENS, type Item } from '../../utils/documentos/partes';
import { chaveDoItem } from '../../utils/documentos/validacao';

export const LIMITE_DA_DESCRICAO = 200;

const TIPOS_DE_DESCONTO = [
  { valor: 'reais', rotulo: 'R$' },
  { valor: 'percentual', rotulo: '%' },
] as const;

const emReais = (centavos: number) => formatarReais(centavos / 100);

interface ItensDoDocumentoProps {
  itens: readonly Item[];
  onMudarItem: (indice: number, parte: Partial<Item>) => void;
  onAdicionar: () => void;
  onRemover: (indice: number) => void;
  desconto: Desconto;
  onMudarDesconto: (desconto: Desconto) => void;
  totais: Totais;
  /** O erro de um campo (`itens.0.quantidade`, `desconto`...), só quando já é hora de mostrar. */
  erroDe: (chave: string) => string | undefined;
  /** A pessoa saiu de um campo do item `indice` ou do desconto (`null`). */
  onSair: (indice: number | null) => void;
}

/** O desconto como a pessoa o vê no campo: em R$ os centavos viram reais; em % é o número digitado. */
const numeroDoDesconto = (desconto: Desconto) => (desconto.tipo === 'reais' ? desconto.valor / 100 : desconto.valor);

/** Trocar R$ por % (ou o contrário) mantém o número que a pessoa digitou: 10 continua 10. */
function trocarTipo(desconto: Desconto, tipo: TipoDeDesconto): Desconto {
  if (desconto.tipo === tipo) return desconto;
  return { tipo, valor: tipo === 'reais' ? Math.round(desconto.valor * 100) : desconto.valor / 100 };
}

/** O bloco "O que você vai fazer ou vender": os itens, o desconto e os totais (S1 AC 6 a 10). */
export function ItensDoDocumento({
  itens,
  onMudarItem,
  onAdicionar,
  onRemover,
  desconto,
  onMudarDesconto,
  totais,
  erroDe,
  onSair,
}: ItensDoDocumentoProps) {
  const descricoes = React.useRef<(HTMLInputElement | HTMLTextAreaElement | null)[]>([]);
  // "Adicionar item" põe o foco na descrição do item novo, que só existe no render seguinte.
  const [pedidosDeFoco, setPedidosDeFoco] = React.useState(0);
  React.useEffect(() => {
    if (pedidosDeFoco > 0) descricoes.current[itens.length - 1]?.focus();
    // Só um novo pedido move o foco; mudar a lista por outro caminho não pode roubá-lo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidosDeFoco]);

  const cheio = itens.length >= MAXIMO_DE_ITENS;

  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {itens.map((item, i) => (
          <li key={i} className="flex flex-col gap-2.5 rounded-[10px] border border-ui-line p-3.5" onBlur={() => onSair(i)}>
            <div className="flex items-center justify-between text-[13px] font-semibold text-ui-muted">
              Item {i + 1}
              <button
                type="button"
                aria-label={`Remover item ${i + 1}`}
                onClick={() => onRemover(i)}
                className="flex size-10 items-center justify-center rounded-lg border border-ui-line text-ui-muted hover:text-ui-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand-blue"
              >
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </div>
            <CampoDoDocumento
              rotulo="Descrição"
              tipo="longo"
              valor={item.descricao}
              onChange={(descricao) => onMudarItem(i, { descricao })}
              maxLength={LIMITE_DA_DESCRICAO}
              erro={erroDe(chaveDoItem(i, 'descricao'))}
              inputRef={(entrada) => {
                descricoes.current[i] = entrada;
              }}
            />
            <div className="grid grid-cols-[84px_minmax(0,1fr)] gap-2.5">
              <Campo
                rotulo="Qtd."
                valor={item.quantidade}
                onChange={(quantidade) => onMudarItem(i, { quantidade })}
                erro={erroDe(chaveDoItem(i, 'quantidade'))}
              />
              <Campo
                rotulo="Valor unitário"
                prefixo="R$"
                valor={item.valorCentavos / 100}
                onChange={(reais) => onMudarItem(i, { valorCentavos: Math.max(0, Math.round(reais * 100)) })}
                erro={erroDe(chaveDoItem(i, 'valorCentavos'))}
              />
            </div>
            <p className="m-0 text-right text-[15px] font-semibold [font-variant-numeric:tabular-nums]">
              {emReais(totalDaLinha(item.quantidade, item.valorCentavos))}
            </p>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-1.5">
        <Botao
          variante="contorno"
          retangular
          disabled={cheio}
          onClick={() => {
            onAdicionar();
            setPedidosDeFoco((n) => n + 1);
          }}
        >
          <Plus size={18} aria-hidden="true" className="mr-2" />
          Adicionar item
        </Botao>
        {cheio && <p className="m-0 text-[13px] leading-[1.45] text-ui-muted">Até {MAXIMO_DE_ITENS} itens por orçamento.</p>}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_104px] items-end gap-2.5" onBlur={() => onSair(null)}>
        <Campo
          rotulo="Desconto (opcional)"
          valor={numeroDoDesconto(desconto)}
          onChange={(numero) =>
            onMudarDesconto({
              tipo: desconto.tipo,
              valor: Math.max(0, desconto.tipo === 'reais' ? Math.round(numero * 100) : numero),
            })
          }
          erro={erroDe('desconto')}
        />
        <EscolhaUnica
          legenda="Tipo do desconto"
          legendaOculta
          estilo="segmentado"
          opcoes={TIPOS_DE_DESCONTO}
          valor={desconto.tipo}
          onChange={(tipo) => onMudarDesconto(trocarTipo(desconto, tipo))}
        />
      </div>

      <dl className="m-0 flex flex-col gap-1.5 border-t border-ui-line pt-3 text-[15px] text-ui-ink [font-variant-numeric:tabular-nums]">
        <div className="flex justify-between gap-3">
          <dt>Subtotal</dt>
          <dd className="m-0">{emReais(totais.subtotal)}</dd>
        </div>
        {totais.desconto > 0 && (
          <div className="flex justify-between gap-3">
            <dt>Desconto</dt>
            <dd className="m-0">− {emReais(totais.desconto)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3 text-lg font-bold">
          <dt>Total</dt>
          <dd className="m-0">{emReais(totais.total)}</dd>
        </div>
      </dl>
    </>
  );
}
