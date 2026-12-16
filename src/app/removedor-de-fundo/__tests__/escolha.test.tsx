import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Page from '../page';
import { arquivoDeImagem } from '@/test/canvasFalso';
import {
  CHAVE_REMOVEDOR,
  UUID_V4,
  abrirPagina,
  avancar,
  botaoTirar,
  campoDoArquivo,
  chegarAoResultado,
  desmontarPagina,
  escolher,
  fotoDe,
  MASCARA_B64,
  marcarTipo,
  prepararPagina,
  principal,
} from '@/test/removedor';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => prepararPagina());
afterEach(() => desmontarPagina());

const ERRO_DA_IMAGEM = 'Não conseguimos abrir essa imagem. Use JPG, PNG ou WebP de até 20 MB.';
const TIPOS = ['Produto', 'Logo', 'Pessoa', 'Outro'] as const;
const guardado = () => JSON.parse(localStorage.getItem(CHAVE_REMOVEDOR) ?? 'null') as Record<string, unknown> | null;
const marcado = () => principal().getAllByRole('radio').find((r) => (r as HTMLInputElement).checked);

describe('removedor de fundo: a escolha da imagem e do tipo', () => {
  it('C1: a página mostra o cabeçalho, o título, a frase, os dois blocos, o campo e o botão desabilitado', () => {
    const { container } = abrirPagina();
    expect(screen.getByRole('link', { name: /Todas as ferramentas/ })).toHaveAttribute('href', '/');
    expect(within(screen.getByRole('contentinfo')).getByText('Seus dados ficam neste aparelho.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Tirar o fundo da imagem' })).toBeInTheDocument();
    expect(principal().getByText('Tire o fundo da foto do produto, do logo ou da sua foto, grátis')).toBeInTheDocument();

    const bloco1 = principal().getByRole('region', { name: 'Escolha a imagem' });
    expect(within(bloco1).getByRole('button', { name: 'Escolher imagem' })).toBeInTheDocument();
    const campo = campoDoArquivo(bloco1);
    expect(campo).not.toBeNull();
    expect(campo.accept.split(',').map((t) => t.trim()).sort()).toEqual(['image/jpeg', 'image/png', 'image/webp']);
    expect(campoDoArquivo(container)).toBe(campo);

    expect(principal().getByRole('region', { name: 'O que tem na imagem' })).toBeInTheDocument();
    expect(botaoTirar()).toBeDisabled();
  });

  it('C1: "Escolher imagem" abre o campo de arquivo', () => {
    abrirPagina();
    const clique = vi.spyOn(campoDoArquivo(), 'click');
    fireEvent.click(principal().getByRole('button', { name: 'Escolher imagem' }));
    expect(clique).toHaveBeenCalledTimes(1);
  });

  it('C2: 4 opções na ordem, "Produto" marcada na primeira visita', () => {
    abrirPagina();
    const bloco2 = principal().getByRole('region', { name: 'O que tem na imagem' });
    const opcoes = within(bloco2).getAllByRole('radio');
    expect(opcoes.map((o) => o.getAttribute('aria-label') ?? o.closest('label')?.textContent?.trim())).toEqual([
      ...TIPOS,
    ]);
    expect(within(bloco2).getByRole('radio', { name: 'Produto' })).toBeChecked();
    expect(opcoes.filter((o) => (o as HTMLInputElement).checked)).toHaveLength(1);
  });

  it.each([
    ['produto', 'Produto'],
    ['logo', 'Logo'],
    ['pessoa', 'Pessoa'],
    ['outro', 'Outro'],
  ])('C2: com tipo %s guardado, abre com "%s" marcada', (tipo, nome) => {
    localStorage.setItem(
      CHAVE_REMOVEDOR,
      JSON.stringify({ visitante_id: '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f', tipo }),
    );
    abrirPagina();
    expect(principal().getByRole('radio', { name: nome })).toBeChecked();
    expect(marcado()).toBe(principal().getByRole('radio', { name: nome }));
  });

  it('C2: trocar a opção grava o novo tipo', () => {
    abrirPagina();
    for (const [nome, tipo] of [
      ['Logo', 'logo'],
      ['Pessoa', 'pessoa'],
      ['Outro', 'outro'],
      ['Produto', 'produto'],
    ] as const) {
      marcarTipo(nome);
      expect(principal().getByRole('radio', { name: nome })).toBeChecked();
      expect(guardado()?.tipo).toBe(tipo);
    }
  });

  it('C3: a primeira visita grava um UUID v4, e reabrir a página traz o mesmo', () => {
    const { unmount } = abrirPagina();
    const primeiro = guardado();
    expect(primeiro?.visitante_id).toMatch(UUID_V4);
    expect(Object.keys(primeiro ?? {}).every((k) => k === 'visitante_id' || k === 'tipo')).toBe(true);
    unmount();

    abrirPagina();
    expect(guardado()?.visitante_id).toBe(primeiro?.visitante_id);
  });

  it('C3: reabrir a página vinda do servidor (hidratação) mantém o visitante_id e o tipo guardados', async () => {
    const id = '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f';
    localStorage.setItem(CHAVE_REMOVEDOR, JSON.stringify({ visitante_id: id, tipo: 'logo' }));
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Page />);
    document.body.appendChild(container);
    render(<Page />, { container, hydrate: true });
    await avancar(0);
    expect(guardado()).toEqual({ visitante_id: id, tipo: 'logo' });
    expect(principal().getByRole('radio', { name: 'Logo' })).toBeChecked();
  });

  it.each([
    ['texto que não é JSON', 'isto não é json', 'novo', 'Produto'],
    ['visitante_id que não é UUID v4', JSON.stringify({ visitante_id: 'abc', tipo: 'logo' }), 'novo', 'Logo'],
    [
      'UUID de outra versão',
      JSON.stringify({ visitante_id: '6f1c2d3e-4b5a-1c6d-8e7f-0a1b2c3d4e5f', tipo: 'pessoa' }),
      'novo',
      'Pessoa',
    ],
    [
      'tipo fundo',
      JSON.stringify({ visitante_id: '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f', tipo: 'fundo' }),
      '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f',
      'Produto',
    ],
  ])('C3: %s vale como ausente', (_, texto, id, tipo) => {
    localStorage.setItem(CHAVE_REMOVEDOR, texto);
    abrirPagina();
    expect(principal().getByRole('radio', { name: tipo })).toBeChecked();
    const atual = guardado();
    expect(atual?.visitante_id).toMatch(UUID_V4);
    if (id === 'novo') expect(atual?.visitante_id).not.toBe('abc');
    else expect(atual?.visitante_id).toBe(id);
    expect(Object.keys(atual ?? {}).every((k) => k === 'visitante_id' || k === 'tipo')).toBe(true);
  });

  it('C3: localStorage que lança erro não impede a página de abrir com "Produto"', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    abrirPagina();
    expect(principal().getByRole('radio', { name: 'Produto' })).toBeChecked();
    marcarTipo('Logo');
    expect(principal().getByRole('radio', { name: 'Logo' })).toBeChecked();
  });

  it('C3: depois de um recorte pronto, nenhum armazenamento guarda a imagem, o JPEG ou a máscara', async () => {
    const gravados: string[] = [];
    const original = window.localStorage.setItem.bind(window.localStorage);
    vi.spyOn(window.localStorage, 'setItem').mockImplementation((chave: string, valor: string) => {
      gravados.push(`${chave}=${valor}`);
      original(chave, valor);
    });
    abrirPagina();
    await chegarAoResultado();
    expect(principal().getByRole('button', { name: 'Baixar' })).toBeInTheDocument();

    const sessao = Array.from({ length: sessionStorage.length }, (_, i) => {
      const chave = sessionStorage.key(i)!;
      return `${chave}=${sessionStorage.getItem(chave)}`;
    });
    for (const valor of [...gravados, ...sessao]) {
      expect(valor).not.toContain('data:image');
      expect(valor).not.toContain('blob:');
      expect(valor).not.toContain(MASCARA_B64);
    }
    const final = guardado();
    expect(Object.keys(final ?? {}).every((k) => k === 'visitante_id' || k === 'tipo')).toBe(true);
  });

  it.each([
    ['JPG', 'foto.jpg', 'image/jpeg'],
    ['PNG', 'logo.png', 'image/png'],
    ['WebP', 'foto.webp', 'image/webp'],
  ])('C4: escolher um %s que abre habilita "Tirar o fundo" e mostra a prévia no bloco 1', async (_, nome, tipo) => {
    abrirPagina();
    await escolher(arquivoDeImagem(nome, fotoDe(800, 600), { tipo }));
    expect(botaoTirar()).toBeEnabled();
    const bloco1 = principal().getByRole('region', { name: 'Escolha a imagem' });
    const previa = within(bloco1).getByRole('img', { name: 'A imagem escolhida' });
    expect(previa.getAttribute('src')).toMatch(/^blob:/);
  });

  it('C5: arquivo que não abre mostra a mensagem, sem prévia e sem chamar a API', async () => {
    abrirPagina();
    const antes = vi.mocked(fetch).mock.calls.length;
    await escolher(arquivoDeImagem('quebrada.jpg', 'falha'));
    expect(principal().getByText(ERRO_DA_IMAGEM)).toBeInTheDocument();
    expect(botaoTirar()).toBeDisabled();
    expect(principal().queryByRole('img', { name: 'A imagem escolhida' })).toBeNull();
    expect(vi.mocked(fetch).mock.calls.length).toBe(antes);
  });

  it('C5: arquivo de 20 971 521 bytes mostra a mensagem, sem chamar a API', async () => {
    abrirPagina();
    const antes = vi.mocked(fetch).mock.calls.length;
    await escolher(arquivoDeImagem('grande.jpg', fotoDe(4000, 3000), { tamanho: 20_971_521 }));
    expect(principal().getByText(ERRO_DA_IMAGEM)).toBeInTheDocument();
    expect(botaoTirar()).toBeDisabled();
    expect(vi.mocked(fetch).mock.calls.length).toBe(antes);
  });

  it('C5: arquivo de exatamente 20 971 520 bytes que abre é aceito', async () => {
    abrirPagina();
    const antes = vi.mocked(fetch).mock.calls.length;
    await escolher(arquivoDeImagem('limite.jpg', fotoDe(4000, 3000), { tamanho: 20_971_520 }));
    expect(principal().queryByText(ERRO_DA_IMAGEM)).toBeNull();
    expect(botaoTirar()).toBeEnabled();
    expect(vi.mocked(fetch).mock.calls.length).toBe(antes);
  });

  it('C5: depois do erro, escolher uma imagem boa tira a mensagem', async () => {
    abrirPagina();
    await escolher(arquivoDeImagem('quebrada.jpg', 'falha'));
    await escolher(arquivoDeImagem('boa.jpg', fotoDe(800, 600)));
    expect(principal().queryByText(ERRO_DA_IMAGEM)).toBeNull();
    expect(botaoTirar()).toBeEnabled();
  });
});
