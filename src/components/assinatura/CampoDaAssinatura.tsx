'use client';

import React from 'react';
import clsx from 'clsx';

interface CampoDaAssinaturaProps {
  rotulo: string;
  valor: string;
  onChange: (valor: string) => void;
  onBlur: () => void;
  maxLength: number;
  placeholder?: string;
  /** Ajuda sempre visível embaixo do rótulo. */
  ajuda?: string;
  /** Só vem preenchido quando já é hora de mostrar (S1 AC 8). */
  erro?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
}

/** Campo de texto do gerador de assinatura, com a ajuda em cima e o erro embaixo da entrada. */
export function CampoDaAssinatura({
  rotulo,
  valor,
  onChange,
  onBlur,
  maxLength,
  placeholder,
  ajuda,
  erro,
  inputMode,
  autoComplete = 'off',
}: CampoDaAssinaturaProps) {
  const id = React.useId();
  const descricao = [ajuda && `${id}-ajuda`, erro && `${id}-erro`].filter(Boolean).join(' ') || undefined;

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
      <input
        id={id}
        type="text"
        value={valor}
        maxLength={maxLength}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricao}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className={clsx(
          'h-12 w-full min-w-0 rounded-lg bg-ui-bg px-3.5 text-base text-ui-ink placeholder:text-ui-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-brand-blue',
          erro ? 'border-2 border-ui-erro' : 'border border-ui-line-strong',
        )}
      />
      {erro && (
        <p id={`${id}-erro`} className="m-0 text-[13px] font-medium leading-[1.45] text-ui-erro">
          {erro}
        </p>
      )}
    </div>
  );
}
