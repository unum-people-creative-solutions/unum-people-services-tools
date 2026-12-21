import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Home, { metadata } from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

const GRUPO = 'Sua página e seu cartão';
const FRASE_LINK = 'Uma página com todos os seus links para pôr no Instagram. Grátis.';
const FRASE_CARTAO = 'Seu contato num link e num QR code: o cliente salva no celular com um toque. Grátis.';

// O jsdom não tem layout e cola o título à frase; no navegador há um espaço entre os dois.
describe('bio-e-cartao: os dois cards na home (S1)', () => {
  it('[C1] o grupo "Sua página e seu cartão" é o segundo, depois de "Vender no WhatsApp" e antes de "Contas do negócio"', () => {
    render(<Home />);
    const esperados = ['Vender no WhatsApp', GRUPO, 'E-mail profissional', 'Contas do negócio', 'Orçamento e recibo'];
    const regioes = screen.getAllByRole('region').filter((regiao) => esperados.includes(regiao.querySelector('h2')?.textContent ?? ''));
    expect(regioes.map((regiao) => regiao.querySelector('h2')?.textContent)).toEqual(esperados);
    for (const nome of esperados) {
      expect(screen.getByRole('region', { name: nome })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: nome })).toBeInTheDocument();
    }
  });

  it('[C2] o grupo tem 2 cards, "Link na bio" e depois "Cartão de visita digital"', () => {
    render(<Home />);
    const cards = within(screen.getByRole('region', { name: GRUPO })).getAllByRole('link');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('Link na bio');
    expect(cards[1]).toHaveTextContent('Cartão de visita digital');
  });

  it('[C3] o card "Link na bio" leva a /link-na-bio e o nome é o título seguido da frase', () => {
    render(<Home />);
    const card = within(screen.getByRole('region', { name: GRUPO })).getAllByRole('link')[0];
    expect(card).toHaveAttribute('href', '/link-na-bio');
    expect(card.textContent).toMatch(new RegExp(`^Link na bio\\s?${FRASE_LINK.replace(/[.]/g, '\\.')}$`));
  });

  it('[C4] o card "Cartão de visita digital" leva a /cartao-de-visita-digital e o nome é o título seguido da frase', () => {
    render(<Home />);
    const card = within(screen.getByRole('region', { name: GRUPO })).getAllByRole('link')[1];
    expect(card).toHaveAttribute('href', '/cartao-de-visita-digital');
    expect(card.textContent).toMatch(new RegExp(`^Cartão de visita digital\\s?${FRASE_CARTAO.replace(/[.]/g, '\\.')}$`));
  });

  it('[C5] a descrição da home é exatamente a nova', () => {
    expect(metadata.description).toBe(
      'Ferramentas grátis para MEI e pequenos negócios: QR code, link do WhatsApp, link na bio, cartão de visita digital, quanto cobrar, se vale a pena anunciar e quais serviços compensam.',
    );
  });

  it('[C6] o aviso da home nomeia as duas exceções, a home não diz mais "não pedem cadastro" e nenhum dos dois cards diz "sem cadastro"', () => {
    render(<Home />);
    expect(
      screen.getAllByText(
        'Sem cadastro, menos no Link na bio e no Cartão de visita, que pedem conta grátis. O que você digita fica neste aparelho.',
      ),
    ).toHaveLength(1);
    expect(screen.queryByText(/n[ãa]o pedem cadastro/i)).not.toBeInTheDocument();
    expect(
      screen.getByText('Contas simples, explicadas passo a passo, para MEI, autônomos e pequenos negócios. Funcionam no celular.'),
    ).toBeInTheDocument();
    for (const card of within(screen.getByRole('region', { name: GRUPO })).getAllByRole('link')) {
      expect(card.textContent).not.toMatch(/sem cadastro/i);
    }
  });
});
