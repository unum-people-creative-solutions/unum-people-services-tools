import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Page, { metadata } from '../page';
import { GuiaOrcamento } from '@/components/guias/GuiaOrcamento';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const DICAS = [
  'Descreva o serviço com detalhe: o que está incluído e o que não está.',
  'Ponha validade curta. O preço do material muda, e o prazo ajuda o cliente a decidir.',
  'Diga como o cliente paga e quando: entrada, parcelas, Pix.',
  'Mande no mesmo dia em que o cliente pediu.',
  'Se ele não responder em 2 dias, mande uma mensagem curta perguntando se ficou alguma dúvida.',
];

describe('orcamento: a página e a busca (S4 AC 3 e 4)', () => {
  it('[C100] exporta o title absoluto e a descrição do plano', () => {
    expect(metadata.title).toEqual({
      absolute: 'Gerador de orçamento grátis: orçamento online em PDF | Unum People Tools',
    });
    expect(metadata.description).toBe(
      'Faça orçamento online grátis: seus dados, os itens, o total e a validade. Baixe em PDF ou mande pelo WhatsApp. Sem cadastro.',
    );
  });

  it('[C101] o sitemap tem /gerador-de-orcamento, uma vez só, com changefreq monthly e priority 0.8', () => {
    const sitemap = readFileSync(path.join(process.cwd(), 'public/sitemap.xml'), 'utf8');
    const entradas = sitemap.match(/<url>[\s\S]*?<\/url>/g) ?? [];
    const entrada = entradas.filter((e) => e.includes('<loc>https://tools.unumpeople.com.br/gerador-de-orcamento</loc>'));
    expect(entrada).toHaveLength(1);
    expect(entrada[0]).toContain('<changefreq>monthly</changefreq>');
    expect(entrada[0]).toContain('<priority>0.8</priority>');
  });
});

describe('orcamento: o guia e o convite (S4 AC 5 e 6)', () => {
  it('[C102] o recolhível do guia vem fechado', () => {
    render(<Page />);
    const detalhes = screen.getByText('Como fazer um orçamento que o cliente aprova').closest('details') as HTMLDetailsElement;
    expect(detalhes.open).toBe(false);
  });

  it('[C102] o título do recolhível leva a seta da captura, que o guia das outras ferramentas não tem', () => {
    render(<Page />);
    const resumo = screen.getByText('Como fazer um orçamento que o cliente aprova').closest('summary') as HTMLElement;
    expect(resumo.querySelector('svg.lucide-chevron-down')).not.toBeNull();
  });

  it('[C102] o guia é um Server Component e renderiza as 5 dicas exatas', () => {
    const fonte = readFileSync(path.join(process.cwd(), 'src/components/guias/GuiaOrcamento.tsx'), 'utf8');
    expect(fonte).not.toMatch(/['"]use client['"]/);
    const html = renderToStaticMarkup(<GuiaOrcamento />);
    for (const dica of DICAS) expect(html).toContain(dica);
    expect((html.match(/<li>/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });

  it.each(DICAS.map((d) => [d]))('[C102] a página mostra a dica "%s"', (dica) => {
    render(<Page />);
    expect(screen.getByText(dica)).toBeInTheDocument();
  });

  it('[C103] a página termina com o convite e o link para a página da Unum', () => {
    render(<Page />);
    const link = screen.getByRole('link', { name: 'Criar minha página' });
    expect(link).toHaveAttribute('href', 'https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=orcamento');
    const frase = link.closest('p') as HTMLElement;
    expect(frase).toHaveTextContent(
      'Quer que o cliente encontre seus serviços e preços antes de pedir orçamento? Crie a sua página. Criar minha página',
    );
    const principal = document.querySelector('main') as HTMLElement;
    expect(principal.lastElementChild).toBe(frase);
  });
});
