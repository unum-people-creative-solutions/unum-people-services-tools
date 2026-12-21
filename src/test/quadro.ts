// Apoio dos testes do quadro da assinatura: um canvas de mentira (o jsdom não desenha) que anota onde a caneta
// passou, e o traço de um ponteiro.
import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';

/** Os pontos por onde a caneta passou, em cada traço que o canvas de mentira desenhou. */
export interface TintaDoQuadro {
  pontos: [number, number][];
  limpou: number;
}

/**
 * Troca o canvas do jsdom (que não desenha) por um que anota os pontos desenhados. `toDataURL` devolve um PNG de
 * mentira que carrega a tinta que havia no canvas naquela hora, para o teste ler o que foi entregue.
 */
export function canvasQueAnota() {
  const tintas = new WeakMap<HTMLCanvasElement, TintaDoQuadro>();
  const tintaDe = (canvas: HTMLCanvasElement) => {
    if (!tintas.has(canvas)) tintas.set(canvas, { pontos: [], limpou: 0 });
    return tintas.get(canvas) as TintaDoQuadro;
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const tinta = tintaDe(this);
    let ultimo: [number, number] | null = null;
    const contexto = {
      // A prévia do documento mede o texto neste canvas: a mesma média por letra que ela usa sem canvas.
      font: '',
      measureText: (texto: string) => ({ width: texto.length * 100 * (contexto.font.startsWith('bold') ? 0.56 : 0.52) }),
      beginPath: () => {
        ultimo = null;
      },
      moveTo: (x: number, y: number) => {
        ultimo = [x, y];
      },
      lineTo: (x: number, y: number) => {
        if (ultimo) tinta.pontos.push(ultimo);
        tinta.pontos.push([x, y]);
        ultimo = [x, y];
      },
      quadraticCurveTo: (_cx: number, _cy: number, x: number, y: number) => {
        if (ultimo) tinta.pontos.push(ultimo);
        tinta.pontos.push([x, y]);
        ultimo = [x, y];
      },
      stroke: () => undefined,
      arc: (x: number, y: number) => tinta.pontos.push([x, y]),
      fill: () => undefined,
      clearRect: () => {
        tinta.pontos.length = 0;
        tinta.limpou += 1;
      },
      scale: () => undefined,
      setTransform: () => undefined,
      save: () => undefined,
      restore: () => undefined,
    };
    return contexto as unknown as CanvasRenderingContext2D;
  });
  const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement) {
    return `data:image/png;base64,${btoa(JSON.stringify(tintaDe(this).pontos))}`;
  });
  return { tintaDe, toDataURL };
}

/** A tinta que veio dentro do PNG de mentira de `canvasQueAnota`. */
export const tintaDoPng = (dataUrl: string): [number, number][] => JSON.parse(atob(dataUrl.replace('data:image/png;base64,', '')));

/** Um traço: o ponteiro desce no primeiro ponto, passa pelos outros e sobe no último. */
export function traco(quadro: HTMLElement, pontos: [number, number][], tipo: 'touch' | 'pen' | 'mouse' = 'mouse') {
  const [primeiro, ...resto] = pontos;
  const comum = { pointerId: 1, pointerType: tipo, isPrimary: true, button: 0 };
  fireEvent.pointerDown(quadro, { ...comum, clientX: primeiro[0], clientY: primeiro[1], buttons: 1 });
  resto.forEach(([x, y]) => fireEvent.pointerMove(quadro, { ...comum, clientX: x, clientY: y, buttons: 1 }));
  const fim = resto[resto.length - 1] ?? primeiro;
  fireEvent.pointerUp(quadro, { ...comum, clientX: fim[0], clientY: fim[1], buttons: 0 });
}

export const quadroDaAssinatura = () => screen.getByLabelText('Assine com o dedo (opcional)');
