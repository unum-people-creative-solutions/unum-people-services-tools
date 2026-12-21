import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Home, { metadata } from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

const FRASE = 'Monte o orçamento e mande em PDF pelo WhatsApp. Grátis e sem cadastro.';

describe('orcamento: a home (S4 AC 1 e 2)', () => {
  it('[C97] o grupo "Orçamento e recibo" fica logo depois de "Contas do negócio", com 2 cards', () => {
    render(<Home />);
    const grupo = screen.getByRole('region', { name: 'Orçamento e recibo' });
    expect(screen.getByRole('heading', { level: 2, name: 'Orçamento e recibo' })).toBeInTheDocument();
    expect(within(grupo).getAllByRole('link')).toHaveLength(2);

    const contas = screen.getByRole('region', { name: 'Contas do negócio' });
    expect(contas.nextElementSibling).toBe(grupo);
  });

  it('[C98] o card é um link para /gerador-de-orcamento, com o nome acessível do card inteiro e o ícone FileText', () => {
    render(<Home />);
    // O jsdom não tem layout e cola o título à frase; no navegador há um espaço entre os dois.
    const nome = new RegExp(`^Gerador de orçamento\\s?${FRASE.replace(/[.]/g, '\\.')}$`);
    const card = screen.getByRole('link', { name: nome });
    expect(card).toHaveAttribute('href', '/gerador-de-orcamento');
    expect(card).toHaveTextContent('Gerador de orçamento');
    expect(card).toHaveTextContent(FRASE);
    expect(card.querySelector('svg.lucide-file-text')).not.toBeNull();
  });

  it('[C99] a descrição da home traz "orçamento em PDF" depois de "link do WhatsApp"', () => {
    expect(metadata.description).toBe(
      'Ferramentas grátis para MEI e pequenos negócios: QR code, link do WhatsApp, orçamento em PDF, recibo, quanto cobrar, se vale a pena anunciar e quais serviços compensam. Sem cadastro.',
    );
  });
});
