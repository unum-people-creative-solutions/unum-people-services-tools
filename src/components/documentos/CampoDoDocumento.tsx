'use client';

import React from 'react';
import clsx from 'clsx';

interface CampoDoDocumentoProps {
  rotulo: string;
  valor: string;
  onChange: (valor: string) => void;
  /** Quando a pessoa sai do campo: é a hora de o erro aparecer. */
  onBlur?: () => void;
  /** `texto` (padrão), `data` (`<input type="date">`, que guarda "aaaa-mm-dd") ou `area` (várias linhas). */
  tipo?: 'texto' | 'data' | 'area';
  maxLength?: number;
  placeholder?: string;
  /** Ajuda sempre visível embaixo do rótulo. */
  ajuda?: string;
  /** Só vem preenchido quando já é hora de mostrar. */
  erro?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  inputRef?: React.Ref<HTMLInputElement>;
}

const caixa = (erro: boolean) =>
  clsx(
    'w-full min-w-0 rounded-lg bg-ui-bg px-3.5 text-base text-ui-ink placeholder:text-ui-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-brand-blue',
    erro ? 'border-2 border-ui-erro' : 'border border-ui-line-strong',
  );

/** Campo de texto, de data ou de várias linhas dos geradores de documento: rótulo em cima, ajuda e erro ligados por aria. */
export function CampoDoDocumento({
  rotulo,
  valor,
  onChange,
  onBlur,
  tipo = 'texto',
  maxLength,
  placeholder,
  ajuda,
  erro,
  inputMode,
  autoComplete = 'off',
  inputRef,
}: CampoDoDocumentoProps) {
  const id = React.useId();
  const descricao = [ajuda && `${id}-ajuda`, erro && `${id}-erro`].filter(Boolean).join(' ') || undefined;
  const comum = {
    id,
    value: valor,
    placeholder,
    'aria-invalid': erro ? (true as const) : undefined,
    'aria-describedby': descricao,
    onBlur,
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-medium text-ui-ink">
        {rotulo}
      </label>
      {ajuda && (
        <p id={`${id}-ajuda`} className="m-0 text-[13px] leading-[1.45] text-ui-muted">
          {ajuda}
        </p>
      )}
      {tipo === 'area' ? (
        <textarea
          {...comum}
          rows={3}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          className={clsx(caixa(Boolean(erro)), 'min-h-[76px] resize-y py-3')}
        />
      ) : (
        <input
          {...comum}
          ref={inputRef}
          type={tipo === 'data' ? 'date' : 'text'}
          maxLength={maxLength}
          inputMode={inputMode}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          className={clsx(caixa(Boolean(erro)), 'h-12')}
        />
      )}
      {erro && (
        <p id={`${id}-erro`} className="m-0 text-[13px] font-medium leading-[1.45] text-ui-erro">
          {erro}
        </p>
      )}
    </div>
  );
}
