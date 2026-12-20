import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Page, { metadata } from '../page';
import { GuiaRecibo } from '@/components/guias/GuiaRecibo';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const DICAS = [
  'Escreva o nome completo de quem pagou e, se puder, o CPF ou o CNPJ.',
  'Diga a que se refere o pagamento: o serviço, o produto, o mês ou a parcela.',
  'Confira o valor em número e por extenso: os dois precisam dizer o mesmo.',
  'Assine. No celular, assine com o dedo; para uma assinatura digital, assine o PDF no gov.br.',
  'O recibo comprova o pagamento, mas não substitui a nota fiscal quando ela é obrigatória. O MEI emite nota quando vende para empresa.',
];
const TITULO_DO_GUIA = 'Como fazer um recibo que vale';

describe('recibo: a página e a busca (S4 AC 3 e 4)', () => {
  it('[C103] exporta o title absoluto e a descrição do plano', () => {
    expect(metadata.title).toEqual({
      absolute: 'Gerador de recibo grátis: recibo de pagamento em PDF | Unum People Tools',
    });
    expect(metadata.description).toBe(
      'Faça recibo de pagamento grátis, com o valor por extenso automático, CPF ou CNPJ e assinatura. Baixe em PDF ou mande pelo WhatsApp. Sem cadastro.',
    );
  });

  it('[C104] o sitemap tem /gerador-de-recibo, uma vez só, com changefreq monthly e priority 0.8', () => {
    const sitemap = readFileSync(path.join(process.cwd(), 'public/sitemap.xml'), 'utf8');
    const entradas = sitemap.match(/<url>[\s\S]*?<\/url>/g) ?? [];
    const entrada = entradas.filter((e) => e.includes('<loc>https://tools.unumpeople.com.br/gerador-de-recibo</loc>'));
    expect(entrada).toHaveLength(1);
    expect(entrada[0]).toContain('<changefreq>monthly</changefreq>');
    expect(entrada[0]).toContain('<priority>0.8</priority>');
  });
});

describe('recibo: o guia e o convite (S4 AC 5 e 6)', () => {
  it('[C105] o recolhível do guia vem fechado', () => {
    render(<Page />);
    const detalhes = screen.getByText(TITULO_DO_GUIA).closest('details') as HTMLDetailsElement;
    expect(detalhes.open).toBe(false);
  });

  it('[C105] o guia é um Server Component e renderiza as 5 dicas exatas', () => {
    const fonte = readFileSync(path.join(process.cwd(), 'src/components/guias/GuiaRecibo.tsx'), 'utf8');
    expect(fonte).not.toMatch(/['"]use client['"]/);
    const html = renderToStaticMarkup(<GuiaRecibo />);
    for (const dica of DICAS) expect(html).toContain(dica);
    expect((html.match(/<li>/g) ?? []).length).toBe(5);
  });

  it.each(DICAS.map((d) => [d]))('[C105] a página mostra a dica "%s"', (dica) => {
    render(<Page />);
    expect(screen.getByText(dica)).toBeInTheDocument();
  });

  it('[C106] a página termina com o convite e o link para a página da Unum', () => {
    render(<Page />);
    const link = screen.getByRole('link', { name: 'Criar minha página' });
    expect(link).toHaveAttribute('href', 'https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=recibo');
    const frase = link.closest('p') as HTMLElement;
    expect(frase).toHaveTextContent('Quer que novos clientes te achem e te chamem no WhatsApp? Crie a página do seu negócio. Criar minha página');
    const principal = document.querySelector('main') as HTMLElement;
    expect(principal.lastElementChild).toBe(frase);
  });

  it('[C90] no documento o guia e o convite vêm depois da área "Seu recibo", que vem depois do bloco "Assinatura"', () => {
    render(<Page />);
    const depois = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const assinatura = screen.getByRole('region', { name: 'Assinatura' });
    const area = screen.getByRole('region', { name: 'Seu recibo' });
    const guia = screen.getByText(TITULO_DO_GUIA).closest('details') as HTMLElement;
    const convite = screen.getByRole('link', { name: 'Criar minha página' });
    expect(depois(assinatura, area)).toBe(true);
    expect(depois(area, guia)).toBe(true);
    expect(depois(guia, convite)).toBe(true);
  });
});
