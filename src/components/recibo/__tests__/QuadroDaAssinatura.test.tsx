import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canvasQueAnota, quadroDaAssinatura, tintaDoPng, traco } from '@/test/quadro';
import { QuadroDaAssinatura } from '../QuadroDaAssinatura';

let canvas: ReturnType<typeof canvasQueAnota>;
beforeEach(() => {
  canvas = canvasQueAnota();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PRIMEIRO: [number, number][] = [[10, 40], [20, 20], [30, 60], [50, 30]];
const SEGUNDO: [number, number][] = [[200, 40], [210, 20], [230, 60], [250, 30]];

const abrir = () => {
  const aoMudar = vi.fn();
  render(<QuadroDaAssinatura onMudar={aoMudar} />);
  return aoMudar;
};

describe('recibo: o quadro da assinatura', () => {
  it('[C27] o quadro tem touch-action none e cancela o padrão de pointermove e de touchmove sobre ele', () => {
    abrir();
    const quadro = quadroDaAssinatura();
    expect(quadro.style.touchAction).toBe('none');
    // O que passa nos eventos de rolagem do navegador: `fireEvent` devolve `false` quando o padrão foi cancelado.
    expect(fireEvent.touchMove(quadro)).toBe(false);
    fireEvent.pointerDown(quadro, { pointerId: 1, pointerType: 'touch', clientX: 5, clientY: 5, button: 0 });
    expect(fireEvent.pointerMove(quadro, { pointerId: 1, pointerType: 'touch', clientX: 9, clientY: 9 })).toBe(false);
  });

  it.each([['touch'], ['pen'], ['mouse']] as const)(
    '[C27] o ponteiro "%s" desenha o traço e, ao soltar, entrega o PNG com a largura e a altura do quadro, uma vez',
    (tipo) => {
      const aoMudar = abrir();
      const quadro = quadroDaAssinatura() as HTMLCanvasElement;
      traco(quadro, PRIMEIRO, tipo);

      expect(aoMudar).toHaveBeenCalledTimes(1);
      const assinatura = aoMudar.mock.calls[0][0];
      expect(assinatura.dataUrl).toMatch(/^data:image\/png;base64,/);
      expect(assinatura.largura).toBe(quadro.width);
      expect(assinatura.altura).toBe(quadro.height);
      expect(assinatura.largura).toBeGreaterThan(0);
      expect(assinatura.altura).toBeGreaterThan(0);
      expect(canvas.toDataURL).toHaveBeenCalledWith('image/png');
      // A tinta que foi para o PNG é a do traço: os pontos por onde o ponteiro passou.
      expect(tintaDoPng(assinatura.dataUrl)).toEqual(expect.arrayContaining(PRIMEIRO.map((p) => expect.arrayContaining(p))));
    },
  );

  it('[C27] o mouse sem o botão apertado não desenha', () => {
    const aoMudar = abrir();
    const quadro = quadroDaAssinatura();
    fireEvent.pointerMove(quadro, { pointerId: 1, pointerType: 'mouse', clientX: 9, clientY: 9, buttons: 0 });
    fireEvent.pointerMove(quadro, { pointerId: 1, pointerType: 'mouse', clientX: 19, clientY: 19, buttons: 0 });
    fireEvent.pointerUp(quadro, { pointerId: 1, pointerType: 'mouse', clientX: 19, clientY: 19 });
    expect(aoMudar).not.toHaveBeenCalled();
  });

  it('[C29] "Limpar" apaga o traço do quadro, entrega assinatura nula e o quadro volta a aceitar um traço novo', () => {
    const aoMudar = abrir();
    const quadro = quadroDaAssinatura() as HTMLCanvasElement;
    traco(quadro, PRIMEIRO);
    expect(quadro).toHaveAttribute('data-com-traco', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(aoMudar).toHaveBeenLastCalledWith(null);
    expect(canvas.tintaDe(quadro).pontos).toEqual([]);
    expect(quadro).toHaveAttribute('data-com-traco', 'false');

    traco(quadro, SEGUNDO);
    const nova = aoMudar.mock.calls[aoMudar.mock.calls.length - 1][0];
    expect(nova.dataUrl).toMatch(/^data:image\/png;base64,/);
    // Só a tinta do traço novo: o que havia antes do "Limpar" não volta.
    expect(tintaDoPng(nova.dataUrl).every(([x]) => x >= 200)).toBe(true);
    expect(quadro).toHaveAttribute('data-com-traco', 'true');
  });

  it('[C30] um quadro nunca tocado não entrega assinatura e vale como sem traço', () => {
    const aoMudar = abrir();
    expect(quadroDaAssinatura()).toHaveAttribute('data-com-traco', 'false');
    expect(aoMudar).not.toHaveBeenCalled();
  });

  it('[C30] o quadro depois de "Limpar" vale como sem traço: a última assinatura entregue é nula', () => {
    const aoMudar = abrir();
    traco(quadroDaAssinatura(), PRIMEIRO);
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(aoMudar.mock.calls[aoMudar.mock.calls.length - 1][0]).toBeNull();
    expect(quadroDaAssinatura()).toHaveAttribute('data-com-traco', 'false');
  });

  it('[C30] um toque sem mover o ponteiro não é traço: nada é entregue e o quadro segue sem traço', () => {
    const aoMudar = abrir();
    const quadro = quadroDaAssinatura();
    traco(quadro, [[30, 30]], 'touch');
    expect(aoMudar).not.toHaveBeenCalled();
    expect(quadro).toHaveAttribute('data-com-traco', 'false');
  });

  it('[C30] um toque sem mover depois de um traço não apaga a assinatura que já havia', () => {
    const aoMudar = abrir();
    const quadro = quadroDaAssinatura();
    traco(quadro, PRIMEIRO);
    const antes = aoMudar.mock.calls.length;
    traco(quadro, [[90, 90]]);
    expect(aoMudar).toHaveBeenCalledTimes(antes);
    expect(quadro).toHaveAttribute('data-com-traco', 'true');
  });

  it('[C31] dois traços seguidos ficam na mesma assinatura: a entregue ao soltar o segundo traz a tinta dos dois', () => {
    const aoMudar = abrir();
    const quadro = quadroDaAssinatura();
    traco(quadro, PRIMEIRO);
    const primeira = tintaDoPng(aoMudar.mock.calls[0][0].dataUrl);
    expect(primeira.every(([x]) => x < 100)).toBe(true);

    traco(quadro, SEGUNDO);
    expect(aoMudar).toHaveBeenCalledTimes(2);
    const segunda = tintaDoPng(aoMudar.mock.calls[1][0].dataUrl);
    expect(segunda.some(([x]) => x < 100)).toBe(true);
    expect(segunda.some(([x]) => x >= 200)).toBe(true);
  });

  it('[C25] o quadro traz a linha, o texto "Assine aqui", o botão "Limpar" e a ajuda de que nada fica guardado', () => {
    abrir();
    expect(screen.getByText('Assine com o dedo (opcional)')).toBeInTheDocument();
    expect(screen.getByText('Assine aqui')).toBeInTheDocument();
    expect(document.querySelector('[data-linha-da-assinatura]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Limpar' })).toBeInTheDocument();
    expect(screen.getByText('A assinatura não fica guardada no aparelho.')).toBeInTheDocument();
  });
});
