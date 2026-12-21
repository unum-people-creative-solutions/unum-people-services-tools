'use client';

import React from 'react';
import { Botao } from '../ui/Botao';

interface DadosDoAparelhoProps {
  /** "Novo recibo" ou "Novo orçamento". */
  rotuloDoNovo: string;
  /** A pergunta antes de apagar: o que sai do aparelho. */
  pergunta: string;
  /** Apagou tudo e ainda não mexeram: mostra "Pronto, apagamos tudo.". */
  apagou: boolean;
  /** Começa um documento novo, com o negócio que já está no aparelho. */
  onNovo: () => void;
  /** Depois de "Sim, apagar": apaga os dados do negócio e o documento deste aparelho. */
  onApagar: () => void;
}

/** "Novo …", "Apagar tudo deste aparelho" com a confirmação e "Pronto, apagamos tudo." (S1 AC 12). */
export function DadosDoAparelho({ rotuloDoNovo, pergunta, apagou, onNovo, onApagar }: DadosDoAparelhoProps) {
  const [confirmando, setConfirmando] = React.useState(false);

  return (
    <section aria-label="Dados deste aparelho" className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-[22px] gap-y-1.5">
        <Botao variante="link" className="!font-semibold !text-ui-brand-blue !no-underline" onClick={onNovo}>
          {rotuloDoNovo}
        </Botao>
        {!confirmando && (
          <Botao variante="link" className="!font-semibold !text-ui-brand-blue !no-underline" onClick={() => setConfirmando(true)}>
            Apagar tudo deste aparelho
          </Botao>
        )}
      </div>
      {confirmando && (
        <div className="flex max-w-[640px] flex-col gap-3 rounded-lg bg-ui-bg p-3.5">
          <p className="m-0 text-[15px] font-medium text-ui-ink">{pergunta}</p>
          <div className="flex gap-3">
            <Botao
              retangular
              onClick={() => {
                setConfirmando(false);
                onApagar();
              }}
            >
              Sim, apagar
            </Botao>
            <Botao variante="contorno" retangular autoFocus onClick={() => setConfirmando(false)}>
              Cancelar
            </Botao>
          </div>
        </div>
      )}
      {apagou && (
        <p role="status" className="m-0 text-sm font-medium text-ui-ok">
          Pronto, apagamos tudo.
        </p>
      )}
    </section>
  );
}
