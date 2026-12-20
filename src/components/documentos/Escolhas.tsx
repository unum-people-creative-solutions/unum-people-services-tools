'use client';

import React from 'react';
import clsx from 'clsx';

interface Opcao<V> {
  valor: V;
  rotulo: string;
}

// As pílulas têm 11,6 px de cada lado, medido com a Poppins: com 12,8 "Cartão de crédito" do recibo (sem marca) não
// cabia na primeira linha com Pix e Dinheiro, como na captura dele; com 11 a do orçamento (marcada) cabia, e na captura
// dele quebra.
const foco = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ui-brand-blue';
const legenda = 'mb-2 p-0 text-[15px] font-medium text-ui-ink';

interface EscolhaUnicaProps<V extends string | number> {
  legenda: string;
  /** A legenda só para quem usa leitor de tela. */
  legendaOculta?: boolean;
  opcoes: readonly Opcao<V>[];
  valor: V;
  onChange: (valor: V) => void;
  /**
   * `quadro` (padrão): botões lado a lado com a escolhida contornada. `segmentado`: uma barra, a escolhida cheia.
   * `pilulas`: pílulas que quebram de linha, como as da `EscolhaMultipla`, mas uma só marcada.
   */
  estilo?: 'quadro' | 'segmentado' | 'pilulas';
}

/** Uma escolha entre poucas opções, em botões de rádio (ex.: "Válido por", "R$" ou "%"). */
export function EscolhaUnica<V extends string | number>({
  legenda: titulo,
  legendaOculta = false,
  opcoes,
  valor,
  onChange,
  estilo = 'quadro',
}: EscolhaUnicaProps<V>) {
  const nome = React.useId();

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className={legendaOculta ? 'sr-only' : legenda}>{titulo}</legend>
      <div
        className={clsx(
          estilo === 'pilulas' && 'flex flex-wrap gap-2',
          estilo === 'segmentado' && 'grid h-12 grid-cols-2 overflow-hidden rounded-lg border border-ui-line-strong',
          estilo === 'quadro' && 'grid grid-cols-4 gap-2',
        )}
      >
        {opcoes.map((opcao) => {
          const marcada = opcao.valor === valor;
          return (
            <label
              key={opcao.valor}
              className={clsx(
                'flex cursor-pointer items-center justify-center text-center text-sm',
                foco,
                estilo === 'segmentado' && clsx('min-h-12 font-semibold', marcada ? 'bg-ui-brand-blue text-white' : 'bg-ui-bg text-ui-ink'),
                estilo === 'quadro' &&
                  clsx(
                    'min-h-11 rounded-[10px] font-semibold',
                    marcada ? 'border-2 border-ui-brand-blue text-ui-brand-blue' : 'border border-ui-line text-ui-ink',
                  ),
                estilo === 'pilulas' &&
                  clsx(
                    'min-h-11 rounded-full px-[11.6px]',
                    marcada ? 'border-2 border-ui-brand-blue font-semibold text-ui-brand-blue' : 'border border-ui-line font-medium text-ui-ink',
                  ),
              )}
            >
              <input
                type="radio"
                name={nome}
                checked={marcada}
                onChange={() => onChange(opcao.valor)}
                className="sr-only"
              />
              {opcao.rotulo}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface EscolhaMultiplaProps<V extends string> {
  legenda: string;
  opcoes: readonly Opcao<V>[];
  marcadas: readonly V[];
  onAlternar: (valor: V) => void;
}

/** Várias opções que se marcam e desmarcam à vontade, em caixas de seleção (ex.: "Formas de pagamento"). */
export function EscolhaMultipla<V extends string>({ legenda: titulo, opcoes, marcadas, onAlternar }: EscolhaMultiplaProps<V>) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className={legenda}>{titulo}</legend>
      <div className="flex flex-wrap gap-2">
        {opcoes.map((opcao) => {
          const marcada = marcadas.includes(opcao.valor);
          return (
            <label
              key={opcao.valor}
              className={clsx(
                'flex min-h-11 cursor-pointer items-center rounded-full px-[11.6px] text-sm',
                foco,
                marcada ? 'border-2 border-ui-brand-blue font-semibold text-ui-brand-blue' : 'border border-ui-line font-medium text-ui-ink',
              )}
            >
              <input type="checkbox" checked={marcada} onChange={() => onAlternar(opcao.valor)} className="sr-only" />
              {opcao.rotulo}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
