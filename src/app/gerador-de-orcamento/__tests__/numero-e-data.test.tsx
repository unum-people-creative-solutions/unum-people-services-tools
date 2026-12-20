import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { desenharPdf } from '@/utils/documentos/pdf';
import {
  abrir,
  campo,
  CHAVE_NEGOCIO,
  CHAVE_ORCAMENTO,
  digitar,
  digitarESair,
  guardar,
  NEGOCIO_DA_ANA,
  ORCAMENTO_DA_MARIA,
} from '@/test/orcamento';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

// O desenho é trocado por um espião: aqui se prova que o número e a data fora do domínio não deixam sair PDF.
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn() }));

const MENSAGEM_DO_NUMERO = 'Use um número de 1 a 999999.';
const MENSAGEM_DA_DATA = 'Escolha a data.';
const FALTA_CORRIGIR = 'Para gerar o PDF, falta: corrigir os campos marcados';

const andar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const area = () => screen.getByRole('region', { name: 'Seu orçamento' });
const botaoDaArea = (nome: string) => within(area()).getByRole('button', { name: nome }) as HTMLButtonElement;
const desenhos = () => vi.mocked(desenharPdf).mock.calls.length;
const comErro = (rotulo: string) => campo(rotulo).getAttribute('aria-invalid') === 'true';
const semPrevia = () => screen.queryByLabelText('Prévia do orçamento') === null;

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(2026, 11, 19, 10, 0, 0));
  vi.mocked(desenharPdf).mockReset().mockResolvedValue(new Uint8Array([37, 80, 68, 70, 45]));
  guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
  guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Sem PDF: a área diz o que falta, não há prévia, os botões ficam desabilitados e nada é desenhado. */
async function semPdf() {
  expect(area()).toHaveTextContent(FALTA_CORRIGIR);
  expect(semPrevia()).toBe(true);
  expect(botaoDaArea('Baixar PDF')).toBeDisabled();
  expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeDisabled();
  await andar(5000);
  expect(desenhos()).toBe(0);
}

describe('orcamento: o número e a data fora do domínio (S1 AC 12, S2 AC 1)', () => {
  it.each([['vazio', ''], ['0', '0']])('[C120] o número %s dá o erro, marca o campo e tira o pronto', async (_caso, texto) => {
    abrir();
    digitarESair('Orçamento nº', texto);
    expect(screen.getByText(MENSAGEM_DO_NUMERO)).toBeInTheDocument();
    expect(comErro('Orçamento nº')).toBe(true);
    await semPdf();
  });

  it('[C120] a data vazia dá o erro, marca o campo e tira o pronto', async () => {
    abrir();
    digitarESair('Data', '');
    expect(screen.getByText(MENSAGEM_DA_DATA)).toBeInTheDocument();
    expect(comErro('Data')).toBe(true);
    await semPdf();
  });

  it.each([['1'], ['999999']])('[C120] digitar o número %s tira o erro e o orçamento volta a ficar pronto', async (texto) => {
    abrir();
    digitarESair('Orçamento nº', '');
    digitar('Orçamento nº', texto);
    expect(screen.queryByText(MENSAGEM_DO_NUMERO)).toBeNull();
    expect(comErro('Orçamento nº')).toBe(false);
    expect(area()).not.toHaveTextContent('Para gerar o PDF, falta:');
    await andar(600);
    expect(desenhos()).toBe(1);
    expect(vi.mocked(desenharPdf).mock.calls[0][0]).toMatchObject({ numero: Number(texto) });
  });

  it('[C120] escolher a data 30/12/2026 tira o erro e o orçamento volta a ficar pronto', async () => {
    abrir();
    digitarESair('Data', '');
    digitar('Data', '2026-12-30');
    expect(screen.queryByText(MENSAGEM_DA_DATA)).toBeNull();
    expect(comErro('Data')).toBe(false);
    expect(area()).not.toHaveTextContent('Para gerar o PDF, falta:');
    await andar(600);
    expect(desenhos()).toBe(1);
    expect(vi.mocked(desenharPdf).mock.calls[0][0]).toMatchObject({
      linhasDoCabecalho: ['Data: 30/12/2026', 'Válido até: 14/01/2027'],
    });
  });

  it('[C120] o erro do número só aparece depois que a pessoa sai do campo', () => {
    abrir();
    digitar('Orçamento nº', '');
    expect(screen.queryByText(MENSAGEM_DO_NUMERO)).toBeNull();
    expect(area()).toHaveTextContent(FALTA_CORRIGIR);
    fireEvent.blur(campo('Orçamento nº'));
    expect(screen.getByText(MENSAGEM_DO_NUMERO)).toBeInTheDocument();
  });
});
