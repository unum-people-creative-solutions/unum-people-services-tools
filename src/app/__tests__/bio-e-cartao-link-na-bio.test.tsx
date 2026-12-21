import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Page, { metadata } from '../link-na-bio/page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const H1 = 'Link na bio grátis';
const FRASE =
  'Uma página com tudo o que o cliente precisa: WhatsApp, Pix, endereço, redes e o seu cartão de visita. Num link só, para pôr no Instagram.';
const CRIAR = 'Criar minha página grátis';
const JA_TENHO = 'Já tenho conta na Unum';
const ALT = 'Exemplo de página de links no celular';
const LINHA = 'Quer um cartão de visita? Ele já vem junto:';
const LINK_DA_LINHA = 'veja o cartão de visita digital';

const PASSOS = [
  'Crie sua conta grátis e escolha o endereço: unumbio.app/seunome.',
  'Ponha seus links, o WhatsApp, o Pix e o endereço. Escolha as cores.',
  'Copie o link e cole na bio do Instagram.',
];

const PERGUNTAS: [string, string][] = [
  ['É grátis?', 'Sim. A página e o cartão de visita são grátis e não expiram.'],
  [
    'Preciso de conta?',
    'Sim, uma conta grátis da Unum People. Se você já tem conta na Unum, entra com ela e ativa a página.',
  ],
  ['Posso mudar depois?', 'Sim. Você muda links, cores e dados quando quiser. O link e o QR code continuam os mesmos.'],
  ['Tem anúncio na minha página?', 'Não. A página mostra só a linha “Feito com Unum Bio” no rodapé.'],
];

// A imagem do rodapé (a marca da Unum) não é imagem de conteúdo: o conteúdo da página é o que está em `main`.
const conteudo = () => within(screen.getByRole('main'));

describe('bio-e-cartao: a página "Link na bio" (S2)', () => {
  it('[C7] o título da aba é absoluto e a descrição é a do plano', () => {
    expect(metadata.title).toEqual({ absolute: 'Link na bio grátis: sua página de links | Unum People Tools' });
    expect(metadata.description).toBe(
      'Crie grátis sua página de links para a bio do Instagram e do TikTok: WhatsApp, Pix, endereço e redes num link só. Com cartão de visita digital.',
    );
  });

  it('[C8] mostra, na ordem do documento, o h1, a frase, os dois botões, a imagem, "Como funciona", "Perguntas frequentes" e a linha do cartão', () => {
    render(<Page />);
    const itens: [string, HTMLElement][] = [
      ['h1', screen.getByRole('heading', { level: 1, name: H1 })],
      ['frase', screen.getByText(FRASE)],
      [CRIAR, screen.getByRole('link', { name: CRIAR })],
      [JA_TENHO, screen.getByRole('link', { name: JA_TENHO })],
      ['imagem de exemplo', conteudo().getByRole('img', { name: ALT })],
      ['Como funciona', screen.getByRole('heading', { name: 'Como funciona' })],
      ['Perguntas frequentes', screen.getByRole('heading', { name: 'Perguntas frequentes' })],
      ['linha do cartão', screen.getByText(LINHA)],
    ];
    expect(itens).toHaveLength(8);
    for (let i = 1; i < itens.length; i++) {
      const [anterior, atual] = [itens[i - 1], itens[i]];
      const segue = anterior[1].compareDocumentPosition(atual[1]) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(segue, `"${atual[0]}" deve vir depois de "${anterior[0]}"`).toBeTruthy();
    }
  });

  it('[C9] a imagem de exemplo é /exemplos/exemplo-links.png com o texto alternativo, e é a única imagem de conteúdo', () => {
    render(<Page />);
    const imagens = conteudo().getAllByRole('img');
    expect(imagens).toHaveLength(1);
    expect(imagens[0]).toHaveAttribute('src', '/exemplos/exemplo-links.png');
    expect(imagens[0]).toHaveAttribute('alt', ALT);
  });

  it('[C11] "Como funciona" tem uma lista ordenada com os 3 passos, nesta ordem', () => {
    render(<Page />);
    const lista = within(screen.getByRole('region', { name: 'Como funciona' })).getByRole('list');
    expect(lista.tagName).toBe('OL');
    expect(within(lista).getAllByRole('listitem').map((item) => item.textContent)).toEqual(PASSOS);
  });

  it('[C12] "Perguntas frequentes" tem 4 Recolhivel fechados, na ordem, com a pergunta e a resposta exatas', () => {
    render(<Page />);
    const regiao = screen.getByRole('region', { name: 'Perguntas frequentes' });
    const detalhes = Array.from(regiao.querySelectorAll('details'));
    expect(detalhes).toHaveLength(PERGUNTAS.length);
    detalhes.forEach((detalhe, i) => {
      const [pergunta, resposta] = PERGUNTAS[i];
      expect(detalhe.open, pergunta).toBe(false);
      expect(detalhe.querySelector('summary')?.textContent, pergunta).toBe(pergunta);
      expect(within(detalhe).getByText(resposta), pergunta).toBeInTheDocument();
    });
  });

  it('[C13] a linha do cartão traz o link "veja o cartão de visita digital" para /cartao-de-visita-digital, sem utm_', () => {
    render(<Page />);
    const link = screen.getByRole('link', { name: LINK_DA_LINHA });
    expect(link.getAttribute('href')).toBe('/cartao-de-visita-digital');
    expect(link.closest('p')).toBe(screen.getByText(LINHA));
  });

  it.each([
    [CRIAR, 'https://bio.unumpeople.com.br/criar'],
    [JA_TENHO, 'https://bio.unumpeople.com.br/'],
  ])('[C14] o botão "%s" leva a %s, só com os três utm_ da página', (nome, destino) => {
    render(<Page />);
    const url = new URL(screen.getByRole('link', { name: nome }).getAttribute('href') ?? '');
    const esperado = new URL(destino);
    expect(url.protocol).toBe('https:');
    expect(url.origin).toBe(esperado.origin);
    expect(url.pathname).toBe(esperado.pathname);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      utm_source: 'tools',
      utm_medium: 'convite',
      utm_campaign: 'link-na-bio',
    });
    expect(Array.from(url.searchParams.keys())).toHaveLength(3);
    expect(url.hash).toBe('');
  });
});
