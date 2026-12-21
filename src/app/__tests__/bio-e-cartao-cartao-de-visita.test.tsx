import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Page, { metadata } from '../cartao-de-visita-digital/page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const H1 = 'Cartão de visita digital grátis';
const FRASE =
  'Seu nome, sua profissão, telefone, WhatsApp, e-mail e site num link e num QR code. Quem recebe salva você nos contatos com um toque.';
const CRIAR = 'Criar meu cartão grátis';
const JA_TENHO = 'Já tenho conta na Unum';
const ALT = 'Exemplo de cartão de visita digital no celular';
const LINHA = 'Seu cartão também tem uma página de links:';
const LINK_DA_LINHA = 'veja o link na bio';

const PASSOS = [
  'Crie sua conta grátis e escolha o endereço.',
  'Preencha cargo, empresa, telefone, e-mail e site.',
  'Mande o link pelo WhatsApp, mostre o QR code no celular ou imprima a plaquinha para o balcão.',
];

const PERGUNTAS: [string, string][] = [
  ['É grátis?', 'Sim. O cartão e a página de links são grátis e não expiram.'],
  [
    'Como a pessoa salva meu contato?',
    'Ela abre o seu cartão e toca em “Salvar contato”. No iPhone, o contato abre pronto para salvar. No Android, ela abre o arquivo baixado.',
  ],
  [
    'Preciso imprimir?',
    'Não. Você manda o link ou mostra o QR code na tela. Se quiser, o painel gera a plaquinha para imprimir em A6 ou A4.',
  ],
  [
    'Preciso de conta?',
    'Sim, uma conta grátis da Unum People. Se você já tem conta na Unum, entra com ela e ativa o cartão.',
  ],
];

// A imagem do rodapé (a marca da Unum) não é imagem de conteúdo: o conteúdo da página é o que está em `main`.
const conteudo = () => within(screen.getByRole('main'));

describe('bio-e-cartao: a página "Cartão de visita digital" (S3)', () => {
  it('[C15] o título da aba é absoluto e a descrição é a do plano', () => {
    expect(metadata.title).toEqual({ absolute: 'Cartão de visita digital grátis, com QR code | Unum People Tools' });
    expect(metadata.description).toBe(
      'Crie grátis seu cartão de visita digital: o cliente salva seu contato no celular com um toque. Com QR code e plaquinha para imprimir.',
    );
  });

  it('[C16] mostra, na ordem do documento, o h1, a frase, os dois botões, a imagem, "Como funciona", "Perguntas frequentes" e a linha da página de links', () => {
    render(<Page />);
    const itens: [string, HTMLElement][] = [
      ['h1', screen.getByRole('heading', { level: 1, name: H1 })],
      ['frase', screen.getByText(FRASE)],
      [CRIAR, screen.getByRole('link', { name: CRIAR })],
      [JA_TENHO, screen.getByRole('link', { name: JA_TENHO })],
      ['imagem de exemplo', conteudo().getByRole('img', { name: ALT })],
      ['Como funciona', screen.getByRole('heading', { name: 'Como funciona' })],
      ['Perguntas frequentes', screen.getByRole('heading', { name: 'Perguntas frequentes' })],
      ['linha da página de links', screen.getByText(LINHA)],
    ];
    expect(itens).toHaveLength(8);
    for (let i = 1; i < itens.length; i++) {
      const [anterior, atual] = [itens[i - 1], itens[i]];
      const segue = anterior[1].compareDocumentPosition(atual[1]) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(segue, `"${atual[0]}" deve vir depois de "${anterior[0]}"`).toBeTruthy();
    }
  });

  it('[C17] a imagem de exemplo é /exemplos/exemplo-cartao.png com o texto alternativo, e é a única imagem de conteúdo', () => {
    render(<Page />);
    const imagens = conteudo().getAllByRole('img');
    expect(imagens).toHaveLength(1);
    expect(imagens[0]).toHaveAttribute('src', '/exemplos/exemplo-cartao.png');
    expect(imagens[0]).toHaveAttribute('alt', ALT);
  });

  it('[C19] "Como funciona" tem uma lista ordenada com os 3 passos, nesta ordem', () => {
    render(<Page />);
    const lista = within(screen.getByRole('region', { name: 'Como funciona' })).getByRole('list');
    expect(lista.tagName).toBe('OL');
    expect(within(lista).getAllByRole('listitem').map((item) => item.textContent)).toEqual(PASSOS);
  });

  it('[C20] "Perguntas frequentes" tem 4 Recolhivel fechados, na ordem, com a pergunta e a resposta exatas', () => {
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

  it('[C21] a linha da página de links traz o link "veja o link na bio" para /link-na-bio, sem utm_', () => {
    render(<Page />);
    const link = screen.getByRole('link', { name: LINK_DA_LINHA });
    expect(link.getAttribute('href')).toBe('/link-na-bio');
    expect(link.closest('p')).toBe(screen.getByText(LINHA));
  });

  it.each([
    [CRIAR, 'https://bio.unumpeople.com.br/criar'],
    [JA_TENHO, 'https://bio.unumpeople.com.br/'],
  ])('[C22] o botão "%s" leva a %s, só com os três utm_ da página', (nome, destino) => {
    render(<Page />);
    const url = new URL(screen.getByRole('link', { name: nome }).getAttribute('href') ?? '');
    const esperado = new URL(destino);
    expect(url.protocol).toBe('https:');
    expect(url.origin).toBe(esperado.origin);
    expect(url.pathname).toBe(esperado.pathname);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      utm_source: 'tools',
      utm_medium: 'convite',
      utm_campaign: 'cartao-de-visita',
    });
    expect(Array.from(url.searchParams.keys())).toHaveLength(3);
    expect(url.hash).toBe('');
  });
});
