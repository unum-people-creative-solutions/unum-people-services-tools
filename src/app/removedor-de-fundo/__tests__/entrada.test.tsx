import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Page, { metadata } from '../page';
import { abrirPagina, desmontarPagina, prepararPagina } from '@/test/removedor';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => prepararPagina());
afterEach(() => desmontarPagina());

const CONVITE = 'Quer mostrar esse produto numa página do seu negócio?';

describe('removedor de fundo: a entrada no Tools', () => {
  it('C47: título absoluto e descrição da página', () => {
    expect(metadata.title).toEqual({ absolute: 'Removedor de fundo de imagem grátis | Unum People Tools' });
    expect(metadata.description).toBe(
      'Tire o fundo da foto do produto, do logo ou da sua foto, grátis e direto do celular.',
    );
  });

  it('C48: o sitemap traz a página', () => {
    const xml = readFileSync(join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
    expect(xml).toContain('<loc>https://tools.unumpeople.com.br/removedor-de-fundo</loc>');
  });

  it('C49: o recolhível "Como tirar uma boa foto para recortar" traz as 4 dicas, uma por linha', () => {
    render(<Page />);
    const resumo = within(document.body).getByText('Como tirar uma boa foto para recortar');
    const detalhes = resumo.closest('details') as HTMLDetailsElement;
    expect(detalhes.open).toBe(false);
    const dicas = Array.from(detalhes.querySelectorAll('li')).map((li) => (li.textContent ?? '').toLowerCase());
    expect(dicas).toHaveLength(4);
    expect(dicas[0]).toContain('fundo liso');
    expect(dicas[1]).toContain('luz');
    expect(dicas[2]).toContain('inteiro');
    expect(dicas[3]).toContain('logo');
    expect(dicas[3]).toContain('cor só');
  });

  it('C50: a página termina com o convite e o link "Criar minha página"', () => {
    abrirPagina();
    const link = within(document.body).getByRole('link', { name: 'Criar minha página' });
    expect(link).toHaveAttribute(
      'href',
      'https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=removedor-fundo',
    );
    const convite = within(document.body).getByText(CONVITE);
    const main = document.querySelector('main') as HTMLElement;
    expect(main.lastElementChild).toContainElement(convite);
    expect(main.lastElementChild).toContainElement(link);
    fireEvent.click(link);
  });
});
