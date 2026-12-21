import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Home, { metadata } from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

const FRASE = 'Faça o recibo com o valor por extenso e mande em PDF pelo WhatsApp. Grátis e sem cadastro.';

describe('recibo: a home (S4 AC 1 e 2)', () => {
  it('[C100] o grupo "Orçamento e recibo" tem 2 cards, o "Gerador de recibo" depois do "Gerador de orçamento"', () => {
    render(<Home />);
    const grupo = screen.getByRole('region', { name: 'Orçamento e recibo' });
    const cards = within(grupo).getAllByRole('link');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('Gerador de orçamento');
    expect(cards[1]).toHaveTextContent('Gerador de recibo');
  });

  it('[C101] o card é um link para /gerador-de-recibo, com o nome acessível do card inteiro e o ícone ReceiptText', () => {
    render(<Home />);
    // O jsdom não tem layout e cola o título à frase; no navegador há um espaço entre os dois.
    const nome = new RegExp(`^Gerador de recibo\\s?${FRASE.replace(/[.]/g, '\\.')}$`);
    const card = screen.getByRole('link', { name: nome });
    expect(card).toHaveAttribute('href', '/gerador-de-recibo');
    expect(card).toHaveTextContent(FRASE);
    expect(card.querySelector('svg.lucide-receipt-text')).not.toBeNull();
  });

  it('[C102] a descrição da home traz "recibo" depois de "orçamento em PDF"', () => {
    expect(metadata.description).toBe(
      'Ferramentas grátis para MEI e pequenos negócios: QR code, link do WhatsApp, orçamento em PDF, recibo, quanto cobrar, se vale a pena anunciar e quais serviços compensam. Sem cadastro.',
    );
  });
});
