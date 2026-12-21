import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Home from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

const FRASE = 'Monte sua assinatura com WhatsApp e redes e cole no Gmail ou no Outlook. Grátis.';

describe('Home: Assinatura de e-mail (S4 AC 1)', () => {
  it('[C81] o grupo "E-mail profissional" fica depois de "Vender no WhatsApp" e antes de "Contas do negócio", com um card só', () => {
    render(<Home />);
    const nomes = screen.getAllByRole('region').map((regiao) => regiao.getAttribute('aria-label') ?? regiao.querySelector('h2')?.textContent);
    const ordem = nomes.filter((nome) => ['Vender no WhatsApp', 'E-mail profissional', 'Contas do negócio'].includes(nome ?? ''));
    expect(ordem).toEqual(['Vender no WhatsApp', 'E-mail profissional', 'Contas do negócio']);

    const grupo = screen.getByRole('region', { name: 'E-mail profissional' });
    expect(screen.getByRole('heading', { level: 2, name: 'E-mail profissional' })).toBeInTheDocument();
    expect(within(grupo).getAllByRole('link')).toHaveLength(1);

    // Logo antes de "Contas do negócio"; entre "Vender no WhatsApp" e ele só está o grupo "Sua página e seu cartão".
    const whatsapp = screen.getByRole('region', { name: 'Vender no WhatsApp' });
    const pagina = screen.getByRole('region', { name: 'Sua página e seu cartão' });
    const contas = screen.getByRole('region', { name: 'Contas do negócio' });
    expect(whatsapp.nextElementSibling).toBe(pagina);
    expect(pagina.nextElementSibling).toBe(grupo);
    expect(grupo.nextElementSibling).toBe(contas);
  });

  it('[C82] o card é um link para /gerador-assinatura-email, com o nome acessível do card inteiro e o ícone Mail', () => {
    render(<Home />);
    // No navegador os dois `span` do card são blocos de uma coluna e o nome sai com um espaço entre o
    // título e a frase; o jsdom não tem layout e os cola, então o espaço é opcional aqui.
    const nome = new RegExp(`^Assinatura de e-mail\\s?${FRASE.replace(/[.]/g, '\\.')}$`);
    const card = screen.getByRole('link', { name: nome });
    expect(card).toHaveAttribute('href', '/gerador-assinatura-email');
    expect(card).toHaveTextContent('Assinatura de e-mail');
    expect(card).toHaveTextContent(FRASE);
    // O ícone `Mail` do lucide-react desenha a classe `lucide-mail`.
    expect(card.querySelector('svg.lucide-mail')).not.toBeNull();
  });
});
