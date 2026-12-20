import React from 'react';
import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';

interface RecolhivelProps {
  titulo: string;
  /** Aberto de início. Se mudar para `true` depois (dados carregados), abre. */
  aberto?: boolean;
  /** `simples` (sem moldura), `linha` (filete em cima) ou `cartao` (moldura própria). */
  variante?: 'simples' | 'linha' | 'cartao';
  /** Chamado quando a pessoa abre (não quando fecha). */
  onAbrir?: () => void;
  /** Mostra a seta à direita do título, que vira ao abrir. */
  seta?: boolean;
  children: React.ReactNode;
}

const porVariante = {
  simples: '',
  linha: 'border-t border-ui-line pt-3.5',
  cartao: 'rounded-xl border border-ui-line bg-ui-bg px-5 py-1',
} as const;

export function Recolhivel({ titulo, aberto, variante = 'simples', onAbrir, seta, children }: RecolhivelProps) {
  return (
    <details
      open={aberto}
      onToggle={(e) => {
        if (e.currentTarget.open) onAbrir?.();
      }}
      className={clsx('group', porVariante[variante])}
    >
      <summary
        className={clsx(
          'flex cursor-pointer items-center text-[15px] font-medium text-ui-brand-blue',
          variante === 'cartao' ? 'min-h-[52px] text-base font-semibold text-ui-ink' : 'min-h-11',
          seta && 'justify-between gap-3',
        )}
      >
        {titulo}
        {seta && <ChevronDown size={18} aria-hidden="true" className="flex-none transition-transform group-open:rotate-180" />}
      </summary>
      <div className="pb-3 pt-1">{children}</div>
    </details>
  );
}
