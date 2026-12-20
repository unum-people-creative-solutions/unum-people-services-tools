'use client';

import React from 'react';
import clsx from 'clsx';

interface CampoDoDocumentoProps {
  rotulo: string;
  valor: string;
  onChange: (valor: string) => void;
  /** Quando a pessoa sai do campo: é a hora de o erro aparecer. */
  onBlur?: () => void;
  /**
   * `texto` (padrão), `data` (`<input type="date">`, que guarda "aaaa-mm-dd"), `area` (várias linhas) ou
   * `longo`: uma frase que passa de uma linha. O campo cresce com o texto e a quebra de linha, digitada
   * ou colada, vira espaço.
   */
  tipo?: 'texto' | 'data' | 'area' | 'longo';
  maxLength?: number;
  placeholder?: string;
  /** Ajuda sempre visível embaixo do rótulo. */
  ajuda?: string;
  /** Só vem preenchido quando já é hora de mostrar. */
  erro?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  inputRef?: (campo: HTMLInputElement | HTMLTextAreaElement | null) => void;
}

const caixa = (erro: boolean) =>
  clsx(
    'w-full min-w-0 rounded-lg bg-ui-bg px-3.5 text-base text-ui-ink placeholder:text-ui-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-brand-blue',
    erro ? 'border-2 border-ui-erro' : 'border border-ui-line-strong',
  );

/**
 * A altura do campo `longo` acompanha o texto: sem isso a frase fica cortada numa linha só.
 * Devolve o `ref` do `<textarea>`, que também entrega o campo a quem o pediu (`aoMontar`).
 */
function useCampoQueCresce(
  ativo: boolean,
  valor: string,
  aoMontar?: (campo: HTMLTextAreaElement | null) => void,
) {
  const campo = React.useRef<HTMLTextAreaElement | null>(null);
  React.useLayoutEffect(() => {
    if (!ativo) return;
    const ajustar = () => {
      const el = campo.current;
      if (!el) return;
      el.style.height = 'auto';
      // O jsdom não mede (scrollHeight 0): fica a altura mínima da classe.
      if (el.scrollHeight > 0) el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
    };
    ajustar();
    // Girar o celular ou mudar a janela muda onde a frase quebra.
    window.addEventListener('resize', ajustar);
    return () => window.removeEventListener('resize', ajustar);
  }, [ativo, valor]);
  return (el: HTMLTextAreaElement | null) => {
    campo.current = el;
    aoMontar?.(el);
  };
}

const emUmaLinha = (texto: string) => texto.replace(/[\r\n]+/g, ' ');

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
  const refDoLongo = useCampoQueCresce(tipo === 'longo', valor, inputRef);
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
      ) : tipo === 'longo' ? (
        <textarea
          {...comum}
          ref={refDoLongo}
          rows={1}
          maxLength={maxLength}
          inputMode={inputMode}
          autoComplete={autoComplete}
          onChange={(e) => onChange(emUmaLinha(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault();
          }}
          className={clsx(caixa(Boolean(erro)), 'min-h-12 resize-none overflow-hidden py-2.5 leading-6')}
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
