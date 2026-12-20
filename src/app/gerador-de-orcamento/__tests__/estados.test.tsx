import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { desenharPdf } from '@/utils/documentos/pdf';
import { baixarArquivo } from '@/utils/qr/arquivo';
import {
  abrir,
  CHAVE_NEGOCIO,
  CHAVE_ORCAMENTO,
  clicar,
  descricao,
  digitar,
  guardar,
  NEGOCIO_DA_ANA,
  ORCAMENTO_DA_MARIA,
  valorUnitario,
} from '@/test/orcamento';
import { desligarMedicao, enviados, ligarMedicao, URL_USO } from '@/test/medicao';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn() }));
vi.mock('@/utils/qr/arquivo', async (original) => ({
  ...(await original<typeof import('@/utils/qr/arquivo')>()),
  baixarArquivo: vi.fn(),
}));

const BYTES = new Uint8Array([37, 80, 68, 70, 45]);
const area = () => within(screen.getByRole('region', { name: 'Seu orçamento' }));
const andar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(2026, 11, 19, 10, 0, 0));
  vi.mocked(desenharPdf).mockReset().mockResolvedValue(BYTES);
  vi.mocked(baixarArquivo).mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  desligarMedicao();
});

type Estado = 'faltando' | 'preparando' | 'pdf pronto' | 'falhou';

/** O estado que a pessoa vê, pelo texto e pelos botões da área "Seu orçamento". */
function estadoDaPagina(): Estado {
  const baixar = screen.queryByRole('button', { name: /^(Baixar PDF|Preparando o PDF…)$/ }) as HTMLButtonElement;
  const texto = (screen.getByRole('region', { name: 'Seu orçamento' }).textContent ?? '');
  if (texto.includes('Para gerar o PDF, falta:')) {
    expect(baixar).toBeDisabled();
    return 'faltando';
  }
  if (area().queryByRole('alert')?.textContent === 'Não deu para gerar o PDF. Tente de novo.') return 'falhou';
  if (baixar.textContent === 'Preparando o PDF…') {
    expect(baixar).toBeDisabled();
    return 'preparando';
  }
  expect(baixar).toBeEnabled();
  return 'pdf pronto';
}

const preencherOQueFalta = () => {
  digitar('Nome do negócio', 'Ateliê da Ana');
  digitar('Nome do cliente', 'Maria');
  fireEvent.change(descricao(1), { target: { value: 'Conserto' } });
  fireEvent.change(valorUnitario(1), { target: { value: '150' } });
};
const guardarTudo = () => {
  guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
  guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA);
};

describe('orcamento: os estados da página (diagrama do plano)', () => {
  it('[C114] a primeira visita abre em faltando', () => {
    abrir();
    expect(estadoDaPagina()).toBe('faltando');
  });

  it('[C114] com dados completos guardados abre em preparando e vai a pdf pronto', async () => {
    guardarTudo();
    abrir();
    expect(estadoDaPagina()).toBe('preparando');
    await andar(600);
    expect(estadoDaPagina()).toBe('pdf pronto');
  });

  const TRANSICOES: [string, Estado, Estado, () => Promise<void> | void][] = [
    ['faltando -> preparando (negócio, cliente e um item com valor)', 'faltando', 'preparando', preencherOQueFalta],
    ['preparando -> pdf pronto (o PDF foi desenhado)', 'preparando', 'pdf pronto', () => andar(600)],
    [
      'preparando -> falhou (o desenho falha)',
      'preparando',
      'falhou',
      async () => {
        vi.mocked(desenharPdf).mockRejectedValue(new Error('quebrou'));
        await andar(600);
      },
    ],
    ['pdf pronto -> preparando (qualquer mudança)', 'pdf pronto', 'preparando', () => void digitar('Observações (opcional)', 'Nova')],
    [
      'falhou -> preparando (Baixar PDF)',
      'falhou',
      'preparando',
      () => {
        vi.mocked(desenharPdf).mockReturnValue(new Promise(() => undefined));
        clicar('Baixar PDF');
      },
    ],
    ['pdf pronto -> faltando (apagou um campo obrigatório)', 'pdf pronto', 'faltando', () => void digitar('Nome do cliente', '')],
    ['pdf pronto -> faltando (Novo orçamento)', 'pdf pronto', 'faltando', () => void clicar('Novo orçamento')],
  ];

  async function chegarEm(estado: Estado) {
    if (estado === 'faltando') return abrir();
    guardarTudo();
    abrir();
    if (estado === 'preparando') return;
    if (estado === 'falhou') vi.mocked(desenharPdf).mockRejectedValue(new Error('quebrou'));
    await andar(600);
  }

  it.each(TRANSICOES)('[C114] %s', async (_nome, de, para, agir) => {
    await chegarEm(de);
    expect(estadoDaPagina()).toBe(de);
    await agir();
    await andar(0);
    expect(estadoDaPagina()).toBe(para);
  });
});

describe('orcamento: a página não carrega anúncio nem pede rede além da medição (S4 AC 9)', () => {
  it('[C112] usada até o PDF baixado, não tem script nem anúncio, e o único pedido é o sendBeacon da medição', async () => {
    const sendBeacon = ligarMedicao();
    const fetchEspiao = vi.fn();
    vi.stubGlobal('fetch', fetchEspiao);
    const xhr = vi.fn();
    vi.stubGlobal('XMLHttpRequest', xhr);
    guardarTudo();
    abrir();
    await andar(600);
    clicar('Baixar PDF');
    await andar(0);
    expect(baixarArquivo).toHaveBeenCalledTimes(1);

    expect(document.querySelectorAll('script, iframe')).toHaveLength(0);
    expect(document.documentElement.innerHTML).not.toMatch(/adsbygoogle|googlesyndication|ca-pub-|google-adsense/i);
    expect(fetchEspiao).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
    expect(sendBeacon.mock.calls.every(([url]) => url === URL_USO)).toBe(true);
    expect(enviados(sendBeacon).map((e) => e.e)).toEqual(['visita', 'baixou']);
  });
});
