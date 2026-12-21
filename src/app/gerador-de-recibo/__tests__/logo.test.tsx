import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerLogo } from '@/utils/qr/logo';
import { botao, CHAVE_NEGOCIO, clicar, fixarHoje, guardado, guardar, NEGOCIO_DA_ANA } from '@/test/orcamento';
import { abrir } from '@/test/recibo';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

// Só a leitura da imagem é trocada: o jsdom não abre imagem. As mensagens de erro vêm do módulo de verdade.
vi.mock('@/utils/qr/logo', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('@/utils/qr/logo')>()),
  lerLogo: vi.fn(),
}));

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const ENTRADA_DO_ARQUIVO = () => document.querySelector('input[type="file"]') as HTMLInputElement;
const escolherArquivo = (arquivo = new File(['x'], 'logo.jpg', { type: 'image/jpeg' })) =>
  fireEvent.change(ENTRADA_DO_ARQUIVO(), { target: { files: [arquivo] } });

function lerLogoComTamanho(largura: number, altura: number) {
  vi.mocked(lerLogo).mockResolvedValue({ dataUrl: 'data:image/jpeg;base64,/9j/4AAQ', imagem: new Image(), largura, altura });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation((tipo?: string) =>
    tipo === 'image/png' ? 'data:image/png;base64,UE5H' : 'data:image/jpeg;base64,SlBH',
  );
}

describe('recibo: escolher, trocar e tirar o logo (S1 AC 1)', () => {
  it('[C7] "Escolher logo (opcional)" guarda em tools-negocio:v1 um logo PNG', async () => {
    lerLogoComTamanho(1000, 300);
    abrir();
    clicar('Escolher logo (opcional)');
    escolherArquivo();
    await waitFor(() => expect(guardado(CHAVE_NEGOCIO)?.logo).not.toBeNull());
    expect(guardado(CHAVE_NEGOCIO).logo.dataUrl).toMatch(/^data:image\/png;base64,/);
    expect(guardado(CHAVE_NEGOCIO).logo).toEqual({ dataUrl: 'data:image/png;base64,UE5H', largura: 400, altura: 120 });
  });

  it('[C7] com logo o bloco mostra "Trocar logo" e "Tirar logo" e deixa de mostrar "Escolher logo (opcional)"', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    expect(botao('Trocar logo')).toBeInTheDocument();
    expect(botao('Tirar logo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Escolher logo (opcional)' })).not.toBeInTheDocument();
  });

  it('[C7] "Trocar logo" guarda o logo do novo arquivo no lugar do antigo', async () => {
    lerLogoComTamanho(300, 900);
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    clicar('Trocar logo');
    escolherArquivo();
    await waitFor(() => expect(guardado(CHAVE_NEGOCIO).logo.largura).toBe(133));
    expect(guardado(CHAVE_NEGOCIO).logo).toEqual({ dataUrl: 'data:image/png;base64,UE5H', largura: 133, altura: 400 });
  });

  it('[C7] "Tirar logo" grava logo null e traz de volta "Escolher logo (opcional)"', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    clicar('Tirar logo');
    expect(guardado(CHAVE_NEGOCIO).logo).toBeNull();
    expect(botao('Escolher logo (opcional)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tirar logo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Trocar logo' })).not.toBeInTheDocument();
  });
});

describe('recibo: o logo recusado (S1 AC 1)', () => {
  // Aqui o `lerLogo` é o de verdade: os dois arquivos abaixo são recusados antes de qualquer imagem abrir.
  beforeEach(async () => {
    const original = await vi.importActual<typeof import('@/utils/qr/logo')>('@/utils/qr/logo');
    vi.mocked(lerLogo).mockImplementation(original.lerLogo);
  });

  it('[C8] uma imagem de mais de 5 MB mostra a mensagem do erro, não grava logo e deixa o que havia', async () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    escolherArquivo(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'grande.png', { type: 'image/png' }));

    expect(await screen.findByText('Essa imagem passa de 5 MB. Escolha uma menor.')).toBeInTheDocument();
    expect(guardado(CHAVE_NEGOCIO)).toEqual({ ...NEGOCIO_DA_ANA, nome: '' });
  });

  it('[C8] um arquivo que não é imagem mostra "Não deu para abrir essa imagem. Tente outra foto." e não grava logo', async () => {
    abrir();
    escolherArquivo(new File(['texto'], 'nota.txt', { type: 'text/plain' }));

    expect(await screen.findByText('Não deu para abrir essa imagem. Tente outra foto.')).toBeInTheDocument();
    await waitFor(() => expect(guardado(CHAVE_NEGOCIO)).toBeNull());
    expect(botao('Escolher logo (opcional)')).toBeInTheDocument();
  });
});
