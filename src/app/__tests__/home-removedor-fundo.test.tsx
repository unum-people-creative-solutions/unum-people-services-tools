import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Home from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

describe('Home: Removedor de fundo', () => {
  it('C46: a região "Imagens do negócio" traz um único cartão, com a frase e o link', () => {
    render(<Home />);
    const secao = screen.getByRole('region', { name: 'Imagens do negócio' });
    const links = within(secao).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/removedor-de-fundo');
    expect(links[0]).toHaveTextContent('Removedor de fundo');
    expect(links[0]).toHaveTextContent('Tire o fundo da foto do produto ou do logo.');
    expect(
      screen.getByRole('link', { name: /Removedor de fundo.*Tire o fundo da foto do produto ou do logo\./ }),
    ).toHaveAttribute('href', '/removedor-de-fundo');
  });
});
