import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerLogo } from '@/utils/qr/logo';
import {
  abrir,
  botao,
  campo,
  CHAVE_NEGOCIO,
  clicar,
  fixarHoje,
  guardado,
  guardar,
  LOGO,
  NEGOCIO_DA_ANA,
} from '@/test/orcamento';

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
const escolherArquivo = () =>
  fireEvent.change(ENTRADA_DO_ARQUIVO(), { target: { files: [new File(['x'], 'logo.jpg', { type: 'image/jpeg' })] } });

/** Faz o `lerLogo` devolver uma imagem do tamanho dado e o canvas registrar o tamanho em que foi desenhado. */
function lerLogoComTamanho(largura: number, altura: number) {
  vi.mocked(lerLogo).mockResolvedValue({
    dataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
    imagem: new Image(),
    largura,
    altura,
  });
  const desenhos: { largura: number; altura: number }[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement, tipo?: string) {
    desenhos.push({ largura: this.width, altura: this.height });
    return tipo === 'image/png' ? 'data:image/png;base64,UE5H' : 'data:image/jpeg;base64,SlBH';
  });
  return desenhos;
}

describe('O bloco "Seu negócio" sem nada guardado (S1 AC 3)', () => {
  it('[C4] tem os 6 campos com os limites, o botão de logo e a ajuda', () => {
    abrir();
    expect(campo('Nome do negócio')).toHaveAttribute('maxLength', '80');
    expect(campo('CPF ou CNPJ (opcional)')).toBeInTheDocument();
    expect(campo('WhatsApp (opcional)')).toBeInTheDocument();
    expect(campo('E-mail (opcional)')).toHaveAttribute('maxLength', '120');
    expect(campo('Endereço (opcional)')).toHaveAttribute('maxLength', '150');
    expect(campo('Chave Pix (opcional)')).toHaveAttribute('maxLength', '77');
    expect(botao('Escolher logo (opcional)')).toBeInTheDocument();
    expect(screen.getByText('Fica guardado neste aparelho para os próximos orçamentos.')).toBeInTheDocument();
  });
});

describe('Escolher o logo (S1 AC 3)', () => {
  it.each([
    [1000, 300, 400, 120],
    [300, 900, 133, 400],
    [200, 100, 200, 100],
  ])('[C5] uma imagem de %i × %i fica guardada em PNG com %i × %i', async (largura, altura, larguraFinal, alturaFinal) => {
    const desenhos = lerLogoComTamanho(largura, altura);
    abrir();
    clicar('Escolher logo (opcional)');
    escolherArquivo();

    await waitFor(() => expect(guardado(CHAVE_NEGOCIO)?.logo).not.toBeNull());
    expect(guardado(CHAVE_NEGOCIO).logo).toEqual({
      dataUrl: 'data:image/png;base64,UE5H',
      largura: larguraFinal,
      altura: alturaFinal,
    });
    expect(desenhos).toEqual([{ largura: larguraFinal, altura: alturaFinal }]);
  });

  it('[C5] o logo escolhido entra no negócio sem apagar os outros campos', async () => {
    lerLogoComTamanho(1000, 300);
    abrir();
    fireEvent.change(campo('Nome do negócio'), { target: { value: 'Ateliê da Ana' } });
    escolherArquivo();
    await waitFor(() => expect(guardado(CHAVE_NEGOCIO).logo).not.toBeNull());
    expect(guardado(CHAVE_NEGOCIO).nome).toBe('Ateliê da Ana');
  });

  it('[C7·S1] com logo o bloco mostra "Trocar logo" e "Tirar logo" e não "Escolher logo (opcional)"', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    expect(botao('Trocar logo')).toBeInTheDocument();
    expect(botao('Tirar logo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Escolher logo (opcional)' })).not.toBeInTheDocument();
  });

  it('[C7·S1] "Trocar logo" guarda o logo do novo arquivo no lugar do antigo', async () => {
    lerLogoComTamanho(300, 900);
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    clicar('Trocar logo');
    escolherArquivo();
    await waitFor(() => expect(guardado(CHAVE_NEGOCIO).logo.dataUrl).toBe('data:image/png;base64,UE5H'));
    expect(guardado(CHAVE_NEGOCIO).logo).toEqual({ dataUrl: 'data:image/png;base64,UE5H', largura: 133, altura: 400 });
  });

  it('[C7·S1] "Tirar logo" grava logo null e traz de volta "Escolher logo (opcional)"', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    clicar('Tirar logo');
    expect(guardado(CHAVE_NEGOCIO).logo).toBeNull();
    expect(botao('Escolher logo (opcional)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tirar logo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Trocar logo' })).not.toBeInTheDocument();
  });
});

describe('O resumo do negócio guardado (S1 AC 4)', () => {
  it('[C9] abre recolhido com o logo, o nome, o WhatsApp formatado e "Editar", sem os campos', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    abrir();
    expect(screen.getByAltText('Logo do negócio')).toHaveAttribute('src', LOGO.dataUrl);
    expect(screen.getByText('Ateliê da Ana')).toBeInTheDocument();
    expect(screen.getByText('(11) 98765-4321')).toBeInTheDocument();
    expect(botao('Editar')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nome do negócio')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('WhatsApp (opcional)')).not.toBeInTheDocument();
  });

  it('[C9] sem logo o resumo mostra as iniciais do nome, e sem WhatsApp não mostra a linha do número', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, logo: null, telefone: '' });
    abrir();
    expect(screen.queryByAltText('Logo do negócio')).not.toBeInTheDocument();
    expect(screen.getByText('AA')).toBeInTheDocument();
    expect(screen.getByText('Ateliê da Ana')).toBeInTheDocument();
    expect(screen.queryByText(/\(\d\d\)/)).not.toBeInTheDocument();
  });

  it('[C9] um WhatsApp fixo de 10 dígitos sai formatado', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, telefone: '1134567890' });
    abrir();
    expect(screen.getByText('(11) 3456-7890')).toBeInTheDocument();
  });

  it('[C10] "Editar" abre os campos preenchidos com o que está guardado', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    abrir();
    clicar('Editar');
    expect(campo('Nome do negócio').value).toBe('Ateliê da Ana');
    expect(campo('CPF ou CNPJ (opcional)').value).toBe('12.345.678/0001-90');
    expect(campo('WhatsApp (opcional)').value).toBe('(11) 98765-4321');
    expect(campo('E-mail (opcional)').value).toBe('ana@ateliedaana.com.br');
    expect(campo('Endereço (opcional)').value).toBe(NEGOCIO_DA_ANA.endereco);
    expect(campo('Chave Pix (opcional)').value).toBe('ana@ateliedaana.com.br');
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('[C10] um negócio guardado com nome vazio abre com os campos à mostra, sem resumo', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    expect(campo('Nome do negócio').value).toBe('');
    expect(campo('E-mail (opcional)').value).toBe('ana@ateliedaana.com.br');
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('[C10] digitar o nome na primeira visita não recolhe o bloco', () => {
    abrir();
    fireEvent.change(campo('Nome do negócio'), { target: { value: 'Ateliê da Ana' } });
    expect(campo('Nome do negócio').value).toBe('Ateliê da Ana');
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });
});
