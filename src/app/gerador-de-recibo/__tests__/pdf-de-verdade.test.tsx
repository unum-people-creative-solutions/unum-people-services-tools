import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { baixarArquivo } from '@/utils/qr/arquivo';
import { CHAVE_NEGOCIO, digitar, fixarHoje, guardar, NEGOCIO_DA_ANA } from '@/test/orcamento';
import { abrir, CHAVE_RECIBO, RECIBO_DO_EXEMPLO } from '@/test/recibo';
import { textosDoPdf } from '@/test/pdf';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
// Só o download é trocado: o PDF é desenhado pelo `pdf-lib` de verdade.
vi.mock('@/utils/qr/arquivo', async (original) => ({
  ...(await original<typeof import('@/utils/qr/arquivo')>()),
  baixarArquivo: vi.fn(),
}));

const ERRO_AO_GERAR = 'Não deu para gerar o PDF. Tente de novo.';
const area = () => screen.getByRole('region', { name: 'Seu recibo' });
const botaoDaArea = (nome: string) => within(area()).getByRole('button', { name: nome }) as HTMLButtonElement;
/** O PDF fica pronto: 600 ms de espera e o desenho de verdade. */
const esperarOPdf = () => waitFor(() => expect(botaoDaArea('Baixar PDF')).toBeEnabled(), { timeout: 10_000 });

async function baixarEAbrir() {
  fireEvent.click(botaoDaArea('Baixar PDF'));
  await waitFor(() => expect(baixarArquivo).toHaveBeenCalledTimes(1));
  const [arquivo, nome] = vi.mocked(baixarArquivo).mock.calls[0] as [File, string];
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  return { pdf: await PDFDocument.load(bytes), bytes, nome };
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

describe('recibo: o PDF de verdade na página', () => {
  it('[C83] com um logo guardado que o pdf-lib não abre, o PDF sai sem logo, sem a mensagem de erro, e os botões habilitam', async () => {
    // O `LOGO` dos testes tem só a assinatura do PNG: passa na leitura do aparelho, mas não é imagem.
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    guardar(CHAVE_RECIBO, RECIBO_DO_EXEMPLO);
    abrir();
    await esperarOPdf();
    expect(screen.queryByText(ERRO_AO_GERAR)).not.toBeInTheDocument();
    expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeEnabled();
    const { pdf, bytes, nome } = await baixarEAbrir();
    expect(nome).toBe('recibo-7-maria-jose-souza.pdf');
    expect(pdf.getPageCount()).toBe(1);
    expect(imagensDo(pdf)).toHaveLength(0);
    const textos = (await textosDoPdf(bytes))[0].map((t) => t.texto);
    expect(textos).toContain('Recibo nº 7');
    expect(textos).toContain('Ateliê da Ana');
  }, 15_000);

  it('[C39] com o armazenamento bloqueado, a página preenchida gera o PDF de verdade, sem erro na tela', async () => {
    for (const metodo of ['getItem', 'setItem'] as const) {
      vi.spyOn(window.localStorage, metodo).mockImplementation(() => {
        throw new Error('bloqueado');
      });
    }
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome de quem pagou', 'Maria');
    digitar('Valor recebido', '150');
    digitar('Referente a', 'Conserto');
    await esperarOPdf();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const { pdf } = await baixarEAbrir();
    expect(pdf.getPageCount()).toBe(1);
  }, 15_000);
});
