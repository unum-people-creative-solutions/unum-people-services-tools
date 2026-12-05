import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Convite } from '../Convite';

describe('Convite', () => {
  it('é uma linha de texto com um link', () => {
    render(
      <Convite
        texto="Já sabe o seu preço?"
        link="Mostre numa página com botão de WhatsApp →"
        href="https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=quanto-cobrar"
      />,
    );
    expect(screen.getByText(/Já sabe o seu preço\?/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Mostre numa página com botão de WhatsApp →' });
    expect(link).toHaveAttribute(
      'href',
      'https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=quanto-cobrar',
    );
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('avisa o clique no link pelo onClick opcional', () => {
    const aoClicar = vi.fn();
    render(<Convite texto="Vai anunciar?" link="Faça uma página →" href="https://unumpeople.app/" onClick={aoClicar} />);
    const link = screen.getByRole('link', { name: 'Faça uma página →' });
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    expect(aoClicar).toHaveBeenCalledTimes(1);
  });

  it('o clique esquerdo com Ctrl, Cmd ou Shift também chama o onClick uma vez', () => {
    for (const modificador of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
      const aoClicar = vi.fn();
      const { unmount } = render(
        <Convite texto="Vai anunciar?" link="Faça uma página →" href="https://unumpeople.app/" onClick={aoClicar} />,
      );
      const link = screen.getByRole('link', { name: 'Faça uma página →' });
      link.addEventListener('click', (e) => e.preventDefault());
      fireEvent.click(link, modificador);
      expect(aoClicar).toHaveBeenCalledTimes(1);
      unmount();
    }
  });

  it('o botão do meio (auxclick, button 1) chama o onClick uma vez', () => {
    const aoClicar = vi.fn();
    render(<Convite texto="Vai anunciar?" link="Faça uma página →" href="https://unumpeople.app/" onClick={aoClicar} />);
    fireEvent(
      screen.getByRole('link', { name: 'Faça uma página →' }),
      new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
    );
    expect(aoClicar).toHaveBeenCalledTimes(1);
  });

  it('auxclick de outro botão que não o do meio (0, 2, 3 e 4) não chama o onClick', () => {
    const aoClicar = vi.fn();
    render(<Convite texto="Vai anunciar?" link="Faça uma página →" href="https://unumpeople.app/" onClick={aoClicar} />);
    const link = screen.getByRole('link', { name: 'Faça uma página →' });
    for (const button of [0, 2, 3, 4]) {
      fireEvent(link, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button }));
    }
    expect(aoClicar).toHaveBeenCalledTimes(0);
  });

  it('sem onClick o botão do meio não lança erro e o link mantém o href', () => {
    render(<Convite texto="Vai anunciar?" link="Faça uma página →" href="https://unumpeople.app/" />);
    const link = screen.getByRole('link', { name: 'Faça uma página →' });
    // React não deixa o erro de um handler sair do dispatchEvent: ele chega ao window como evento `error`.
    const erros: unknown[] = [];
    const registrar = (e: ErrorEvent) => {
      e.preventDefault();
      erros.push(e.error);
    };
    window.addEventListener('error', registrar);
    try {
      fireEvent(link, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
    } finally {
      window.removeEventListener('error', registrar);
    }
    expect(erros).toEqual([]);
    expect(link).toHaveAttribute('href', 'https://unumpeople.app/');
  });

  it('sem onClick o link continua funcionando', () => {
    render(<Convite texto="Vai anunciar?" link="Faça uma página →" href="https://unumpeople.app/" />);
    expect(screen.getByRole('link', { name: 'Faça uma página →' })).toHaveAttribute('href', 'https://unumpeople.app/');
  });
});
