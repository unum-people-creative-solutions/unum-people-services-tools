'use client';

import React from 'react';
import { Botao } from '../ui/Botao';
import type { Assinatura } from '../../utils/recibo/assinatura';

interface QuadroDaAssinaturaProps {
  /**
   * Entrega a assinatura inteira ao soltar o ponteiro depois de um traço, e `null` depois de "Limpar". Um toque
   * sem mover o ponteiro não é traço e não entrega nada.
   */
  onMudar: (assinatura: Assinatura | null) => void;
}

/** O tamanho do quadro quando o navegador ainda não o mediu (na hora de montar, ou sem layout). */
const LARGURA_PADRAO = 300;
const ALTURA_PADRAO = 150;
const COR_DA_TINTA = '#14142b';
const ESPESSURA_DA_TINTA = 2.5;

/**
 * O quadro "Assine com o dedo (opcional)": desenha com o toque, a caneta ou o mouse e entrega um PNG de fundo
 * transparente do tamanho do quadro. A imagem só vive na memória da página: nada é gravado (door 2).
 */
export function QuadroDaAssinatura({ onMudar }: QuadroDaAssinaturaProps) {
  const idDoRotulo = React.useId();
  const canvas = React.useRef<HTMLCanvasElement | null>(null);
  const [temTraco, setTemTraco] = React.useState(false);
  // O traço em andamento: o ponteiro que desce, o último ponto desenhado e se ele já saiu do lugar.
  const traco = React.useRef<{ id: number; ultimo: [number, number]; moveu: boolean } | null>(null);

  // O tamanho do desenho (em pixels do aparelho) é medido uma vez, quando o quadro monta; depois o CSS o estica.
  React.useLayoutEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const caixa = el.getBoundingClientRect();
    const escala = window.devicePixelRatio || 1;
    el.width = Math.round((caixa.width || LARGURA_PADRAO) * escala);
    el.height = Math.round((caixa.height || ALTURA_PADRAO) * escala);
  }, []);

  // O toque mover a página é o que o navegador faz por padrão: sobre o quadro ele é cancelado. Tem de ser um
  // ouvinte nativo e não passivo, porque o `onTouchMove` do React é passivo e não consegue cancelar.
  React.useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const cancelar = (e: Event) => e.preventDefault();
    el.addEventListener('touchmove', cancelar, { passive: false });
    return () => el.removeEventListener('touchmove', cancelar);
  }, []);

  /** O ponto do ponteiro, em pixels do desenho. */
  const pontoDe = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const el = e.currentTarget;
    const caixa = el.getBoundingClientRect();
    const escalaX = caixa.width > 0 ? el.width / caixa.width : 1;
    const escalaY = caixa.height > 0 ? el.height / caixa.height : 1;
    return [(e.clientX - caixa.left) * escalaX, (e.clientY - caixa.top) * escalaY];
  };

  const comecar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Sem captura o traço só para de seguir o ponteiro quando ele sai do quadro.
    }
    traco.current = { id: e.pointerId, ultimo: pontoDe(e), moveu: false };
  };

  const seguir = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const atual = traco.current;
    if (!atual || atual.id !== e.pointerId) return;
    e.preventDefault();
    const contexto = e.currentTarget.getContext('2d');
    if (!contexto) return;
    const ponto = pontoDe(e);
    contexto.strokeStyle = COR_DA_TINTA;
    contexto.lineWidth = ESPESSURA_DA_TINTA * (window.devicePixelRatio || 1);
    contexto.lineCap = 'round';
    contexto.lineJoin = 'round';
    contexto.beginPath();
    contexto.moveTo(atual.ultimo[0], atual.ultimo[1]);
    contexto.lineTo(ponto[0], ponto[1]);
    contexto.stroke();
    atual.ultimo = ponto;
    atual.moveu = true;
  };

  const terminar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const atual = traco.current;
    if (!atual || atual.id !== e.pointerId) return;
    traco.current = null;
    const el = e.currentTarget;
    try {
      el.releasePointerCapture?.(e.pointerId);
    } catch {
      // O ponteiro já foi solto pelo navegador.
    }
    if (!atual.moveu) return;
    setTemTraco(true);
    onMudar({ dataUrl: el.toDataURL('image/png'), largura: el.width, altura: el.height });
  };

  const limpar = () => {
    const el = canvas.current;
    el?.getContext('2d')?.clearRect(0, 0, el.width, el.height);
    traco.current = null;
    if (temTraco) {
      setTemTraco(false);
      onMudar(null);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span id={idDoRotulo} className="text-[15px] font-medium text-ui-ink">
        Assine com o dedo (opcional)
      </span>
      <div className="relative h-[150px] overflow-hidden rounded-[10px] border-[1.5px] border-dashed border-ui-line-strong bg-ui-bg">
        <canvas
          ref={canvas}
          role="img"
          aria-labelledby={idDoRotulo}
          data-com-traco={temTraco}
          style={{ touchAction: 'none' }}
          className="absolute inset-0 block h-full w-full cursor-crosshair"
          onPointerDown={comecar}
          onPointerMove={seguir}
          onPointerUp={terminar}
          onPointerCancel={terminar}
        />
        <div data-linha-da-assinatura aria-hidden="true" className="pointer-events-none absolute inset-x-[18px] bottom-[34px] border-t border-ui-line" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-[18px] text-xs text-ui-muted">
          Assine aqui
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="m-0 text-[13px] leading-[1.45] text-ui-muted">A assinatura não fica guardada no aparelho.</p>
        <Botao variante="link" className="!font-semibold !text-ui-brand-blue !no-underline" onClick={limpar}>
          Limpar
        </Botao>
      </div>
    </div>
  );
}
