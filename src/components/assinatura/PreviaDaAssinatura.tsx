'use client';

import React from 'react';
import { Botao } from '../ui/Botao';

interface PreviaDaAssinaturaProps {
  /** O HTML do door 2, ou o texto vazio quando ainda não há assinatura. */
  html: string;
  /** Recebe a assinatura da prévia, que é o que se seleciona quando a cópia moderna não funciona. */
  onCopiarAssinatura: (assinatura: HTMLElement | null) => void;
  onCopiarHtml: () => void;
  /** Aviso depois de copiar: o de sucesso ("Código HTML copiado.") ou o de falha (`erro`). */
  aviso: { texto: string; erro?: boolean } | null;
  /** Uma imagem da assinatura não carregou: o endereço dela (S1 AC 12). */
  onImagemFalhou: (endereco: string) => void;
}

/**
 * A prévia (S1 AC 5 e 6): a assinatura dentro de um e-mail de exemplo, com exatamente o HTML que
 * "Copiar código HTML" copia. A assinatura mais larga que a caixa rola dentro dela.
 */
export function PreviaDaAssinatura({ html, onCopiarAssinatura, onCopiarHtml, aviso, onImagemFalhou }: PreviaDaAssinaturaProps) {
  const idDoTitulo = React.useId();
  const corpo = React.useRef<HTMLDivElement>(null);
  const assinatura = React.useRef<HTMLDivElement>(null);
  const avisarFalha = React.useRef(onImagemFalhou);
  React.useEffect(() => {
    avisarFalha.current = onImagemFalhou;
  }, [onImagemFalhou]);

  // As imagens vêm do HTML da assinatura, fora do React: o erro delas não sobe, então é ouvido na descida.
  React.useEffect(() => {
    const caixa = corpo.current;
    if (!caixa) return;
    const aoFalhar = (e: Event) => {
      const alvo = e.target;
      if (alvo instanceof HTMLImageElement) avisarFalha.current(alvo.getAttribute('src') ?? '');
    };
    caixa.addEventListener('error', aoFalhar, true);
    return () => caixa.removeEventListener('error', aoFalhar, true);
  }, []);

  const pronta = html !== '';

  return (
    <section
      aria-labelledby={idDoTitulo}
      className="flex min-w-0 flex-col gap-3.5 rounded-xl border-2 border-ui-brand-blue bg-ui-bg p-5 shadow-[0_6px_18px_rgb(10_28_130/0.08)]"
    >
      <h2 id={idDoTitulo} className="m-0 text-lg font-semibold text-ui-ink">
        {pronta ? 'Sua assinatura está pronta' : 'Sua assinatura'}
      </h2>

      <div className="min-w-0 overflow-hidden rounded-[10px] border border-ui-line">
        <div className="flex flex-col gap-0.5 border-b border-ui-line bg-[#f2f3f8] px-3 py-2 text-[12.5px] text-ui-muted">
          <span>Para: marcos@exemplo.com.br</span>
          <span>Assunto: Orçamento</span>
        </div>
        <div ref={corpo} className="overflow-x-auto bg-white px-3 pb-4 pt-3.5 text-sm text-[#222]">
          {pronta ? (
            <>
              <p className="m-0 mb-3 [font-family:Arial,sans-serif]">Olá, Marcos! Segue o orçamento que combinamos.</p>
              <p className="m-0 mb-3 [font-family:Arial,sans-serif]">Abraço,</p>
              <div ref={assinatura} data-testid="assinatura" dangerouslySetInnerHTML={{ __html: html }} />
            </>
          ) : (
            <p className="m-0 px-3 py-7 text-center text-[14.5px] text-ui-muted">Sua assinatura aparece aqui. Comece pelo seu nome.</p>
          )}
        </div>
      </div>

      <Botao className="w-full gap-2" disabled={!pronta} onClick={() => onCopiarAssinatura(assinatura.current)}>
        Copiar assinatura
      </Botao>
      <Botao variante="contorno" className="w-full gap-2" disabled={!pronta} onClick={onCopiarHtml}>
        Copiar código HTML
      </Botao>

      {/* Fica sempre na página: leitor de tela só anuncia mudança numa região que já existia. Vazia, não
          ocupa o espaço entre os itens da caixa. */}
      <div role="status" className="empty:-mt-3.5">
        {aviso && !aviso.erro && (
          <p className="m-0 rounded-lg bg-ui-ok-bg px-3 py-2.5 text-[14.5px] font-medium text-ui-ok">{aviso.texto}</p>
        )}
      </div>
      {aviso?.erro && (
        <p role="alert" className="m-0 rounded-lg bg-ui-erro-bg px-3 py-2.5 text-[14.5px] font-medium text-ui-erro">
          {aviso.texto}
        </p>
      )}
    </section>
  );
}
