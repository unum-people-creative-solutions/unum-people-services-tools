import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { baixarArquivo } from '@/utils/qr/arquivo';
import {
  abrir,
  CHAVE_NEGOCIO,
  CHAVE_ORCAMENTO,
  descricao,
  digitar,
  fixarHoje,
  guardar,
  NEGOCIO_DA_ANA,
  ORCAMENTO_DA_MARIA,
  valorUnitario,
} from '@/test/orcamento';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
// Só o download é trocado: o PDF é desenhado pelo `pdf-lib` de verdade.
vi.mock('@/utils/qr/arquivo', async (original) => ({
  ...(await original<typeof import('@/utils/qr/arquivo')>()),
  baixarArquivo: vi.fn(),
}));

const ERRO_AO_GERAR = 'Não deu para gerar o PDF. Tente de novo.';
const area = () => screen.getByRole('region', { name: 'Seu orçamento' });
const botaoDaArea = (nome: string) => within(area()).getByRole('button', { name: nome }) as HTMLButtonElement;
/** O PDF fica pronto: 600 ms de espera e o desenho de verdade. */
const esperarOPdf = () => waitFor(() => expect(botaoDaArea('Baixar PDF')).toBeEnabled(), { timeout: 10_000 });

async function baixarEAbrir() {
  fireEvent.click(botaoDaArea('Baixar PDF'));
  await waitFor(() => expect(baixarArquivo).toHaveBeenCalledTimes(1));
  const [arquivo, nome] = vi.mocked(baixarArquivo).mock.calls[0] as [File, string];
  return { pdf: await PDFDocument.load(new Uint8Array(await arquivo.arrayBuffer())), nome };
}

const imagensDo = (pdf: PDFDocument) =>
  pdf.context
    .enumerateIndirectObjects()
    .filter(([, objeto]) => objeto instanceof PDFRawStream && (objeto.dict as PDFDict).get(PDFName.of('Subtype')) === PDFName.of('Image'));

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
  vi.mocked(baixarArquivo).mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('orcamento: o PDF de verdade na página', () => {
  it('[C82] com um logo guardado que o pdf-lib não abre, o PDF sai sem logo e os botões habilitam', async () => {
    // O `LOGO` dos testes tem só a assinatura do PNG: passa na leitura do aparelho, mas não é imagem.
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA);
    abrir();
    await esperarOPdf();
    expect(screen.queryByText(ERRO_AO_GERAR)).not.toBeInTheDocument();
    expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeEnabled();
    const { pdf, nome } = await baixarEAbrir();
    expect(nome).toBe('orcamento-12-maria-jose-souza.pdf');
    expect(pdf.getPageCount()).toBe(1);
    expect(imagensDo(pdf)).toHaveLength(0);
  }, 15_000);

  const semErroNaTela = () => expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  const preencher = () => {
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome do cliente', 'Maria');
    fireEvent.change(descricao(1), { target: { value: 'Conserto' } });
    fireEvent.change(valorUnitario(1), { target: { value: '150' } });
  };

  it('[C40] com o armazenamento bloqueado, a página fica pronta e gera o PDF, sem erro na tela', async () => {
    for (const metodo of ['getItem', 'setItem'] as const) {
      vi.spyOn(window.localStorage, metodo).mockImplementation(() => {
        throw new Error('bloqueado');
      });
    }
    abrir();
    preencher();
    await esperarOPdf();
    semErroNaTela();
    const { pdf } = await baixarEAbrir();
    expect(pdf.getPageCount()).toBe(1);
  }, 15_000);

  it('[C40] com o armazenamento cheio, a página fica pronta e gera o PDF, sem erro na tela', async () => {
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });
    abrir();
    preencher();
    await esperarOPdf();
    semErroNaTela();
    const { pdf } = await baixarEAbrir();
    expect(pdf.getPageCount()).toBe(1);
  }, 15_000);
});
