import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { desenharPdf } from '@/utils/documentos/pdf';
import { baixarArquivo } from '@/utils/qr/arquivo';
import { CHAVE_NEGOCIO, clicar, digitar, guardar, NEGOCIO_DA_ANA } from '@/test/orcamento';
import { canvasQueAnota, quadroDaAssinatura, traco } from '@/test/quadro';
import { abrir, CHAVE_RECIBO, RECIBO_DO_EXEMPLO } from '@/test/recibo';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn() }));
vi.mock('@/utils/qr/arquivo', async (original) => ({
  ...(await original<typeof import('@/utils/qr/arquivo')>()),
  baixarArquivo: vi.fn(),
}));

const BYTES = new Uint8Array([37, 80, 68, 70, 45]);
const FALTA = 'Para gerar o PDF, falta:';
const ERRO_AO_GERAR = 'Não deu para gerar o PDF. Tente de novo.';

const andar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const area = () => screen.getByRole('region', { name: 'Seu recibo' });

/** Uma promessa que o teste resolve ou rejeita quando quiser. */
function adiada<T>() {
  let resolver!: (valor: T) => void;
  let rejeitar!: (erro: unknown) => void;
  const promessa = new Promise<T>((res, rej) => {
    resolver = res;
    rejeitar = rej;
  });
  return { promessa, resolver, rejeitar };
}

/** O estado do plano, lido só pelos botões e pelo texto da área. */
function estado(): 'faltando' | 'preparando' | 'pdf pronto' | 'falhou' {
  const texto = area().textContent ?? '';
  const baixar = within(area()).queryByRole('button', { name: /^(Baixar PDF|Preparando o PDF…)$/ }) as HTMLButtonElement;
  if (texto.includes(FALTA)) {
    expect(baixar).toBeDisabled();
    return 'faltando';
  }
  if (texto.includes(ERRO_AO_GERAR)) {
    expect(baixar).toHaveAccessibleName('Baixar PDF');
    expect(baixar).toBeEnabled();
    return 'falhou';
  }
  if (baixar.textContent === 'Preparando o PDF…') {
    expect(baixar).toBeDisabled();
    return 'preparando';
  }
  expect(baixar).toHaveAccessibleName('Baixar PDF');
  expect(baixar).toBeEnabled();
  return 'pdf pronto';
}

const guardarCompleto = () => {
  guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
  guardar(CHAVE_RECIBO, RECIBO_DO_EXEMPLO);
};
const completar = () => {
  digitar('Nome do negócio', 'Ateliê da Ana');
  digitar('Nome de quem pagou', 'Maria');
  digitar('Valor recebido', '150');
  digitar('Referente a', 'Conserto');
};

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(2026, 11, 19, 10, 0, 0));
  vi.mocked(desenharPdf).mockReset().mockResolvedValue(BYTES);
  vi.mocked(baixarArquivo).mockReset();
  canvasQueAnota();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('recibo: os estados do plano (state transitions)', () => {
  it('[C119] abre em "faltando" na primeira visita', () => {
    abrir();
    expect(estado()).toBe('faltando');
  });

  it('[C119] abre em "preparando" com os dados completos guardados e vira "pdf pronto" quando o PDF é desenhado', async () => {
    guardarCompleto();
    abrir();
    expect(estado()).toBe('preparando');
    await andar(600);
    expect(estado()).toBe('pdf pronto');
  });

  it('[C119] "faltando" vira "preparando" com negócio, quem pagou, valor e "Referente a"', () => {
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome de quem pagou', 'Maria');
    digitar('Valor recebido', '150');
    expect(estado()).toBe('faltando');
    digitar('Referente a', 'Conserto');
    expect(estado()).toBe('preparando');
  });

  it('[C119] "preparando" vira "pdf pronto" quando o PDF é desenhado', async () => {
    abrir();
    completar();
    expect(estado()).toBe('preparando');
    await andar(600);
    expect(estado()).toBe('pdf pronto');
  });

  it('[C119] "preparando" vira "falhou" quando o desenho falha', async () => {
    vi.mocked(desenharPdf).mockRejectedValue(new Error('quebrou'));
    abrir();
    completar();
    expect(estado()).toBe('preparando');
    await andar(600);
    expect(estado()).toBe('falhou');
  });

  it.each([
    ['mudar um campo', () => digitar('Observações (opcional)', 'Entrega na sexta')],
    ['assinar', () => traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]])],
  ])('[C119] "pdf pronto" vira "preparando" ao %s', async (_caso, mudar) => {
    guardarCompleto();
    abrir();
    await andar(600);
    expect(estado()).toBe('pdf pronto');
    mudar();
    await andar(0);
    expect(estado()).toBe('preparando');
  });

  it('[C119] "pdf pronto" vira "preparando" ao "Limpar" a assinatura', async () => {
    guardarCompleto();
    abrir();
    traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);
    await andar(600);
    expect(estado()).toBe('pdf pronto');
    clicar('Limpar');
    await andar(0);
    expect(estado()).toBe('preparando');
  });

  it('[C119] "falhou" vira "preparando" em "Baixar PDF"', async () => {
    vi.mocked(desenharPdf).mockRejectedValueOnce(new Error('quebrou'));
    abrir();
    completar();
    await andar(600);
    expect(estado()).toBe('falhou');
    const de = adiada<Uint8Array>();
    vi.mocked(desenharPdf).mockReturnValue(de.promessa);
    fireEvent.click(within(area()).getByRole('button', { name: 'Baixar PDF' }));
    await andar(0);
    expect(estado()).toBe('preparando');
    de.resolver(BYTES);
    await andar(0);
  });

  it('[C119] "pdf pronto" vira "faltando" ao apagar um campo obrigatório', async () => {
    guardarCompleto();
    abrir();
    await andar(600);
    digitar('Nome de quem pagou', '');
    expect(estado()).toBe('faltando');
  });

  it('[C119] "pdf pronto" vira "faltando" em "Novo recibo"', async () => {
    guardarCompleto();
    abrir();
    await andar(600);
    clicar('Novo recibo');
    expect(estado()).toBe('faltando');
  });
});
