import { PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { desenharPdf } from '@/utils/documentos/pdf';
import type { Negocio } from '@/utils/documentos/negocio';
import { reciboPadrao, type Recibo } from '@/utils/recibo/armazenamento';
import type { Assinatura } from '@/utils/recibo/assinatura';
import { documentoDoRecibo } from '@/utils/recibo/documento';
import { textosDoPdf } from '@/test/pdf';
import { pngRgba } from '@/test/png';

const ANA: Negocio = {
  nome: 'Ateliê da Ana',
  documento: '12345678000190',
  telefone: '11987654321',
  email: 'ana@ateliedaana.com.br',
  endereco: 'Rua das Flores, 120 - Vila Mariana, São Paulo - SP',
  pix: 'ana@ateliedaana.com.br',
  logo: null,
};
const MARIA: Recibo = {
  ...reciboPadrao('2026-12-19'),
  numero: 7,
  proximoNumero: 8,
  pagador: { nome: 'Maria José Souza', telefone: '11912345678', documento: '12345678909', endereco: '' },
  valorCentavos: 35091,
  referente: 'Cortina de linho sob medida, 2,80 m × 2,60 m; Instalação do trilho (orçamento nº 12)',
  cidade: 'São Paulo - SP',
  assinante: 'Ana Paula Ribeiro',
};

/** Um traço escuro na diagonal de um PNG transparente de 60 × 20, como o quadro entrega. */
const TRACO: Assinatura = {
  dataUrl: `data:image/png;base64,${Buffer.from(
    pngRgba(60, 20, (x, y) => (Math.abs(y - Math.round(x / 3)) <= 1 ? [20, 20, 43, 255] : [0, 0, 0, 0])),
  ).toString('base64')}`,
  largura: 60,
  altura: 20,
};

const desenhar = (negocio: Negocio = ANA, recibo: Recibo = MARIA, assinatura: Assinatura | null = TRACO) =>
  desenharPdf(documentoDoRecibo(negocio, recibo, assinatura));

/** As imagens que a página usa (o `XObject` dos recursos dela), cada uma com o dicionário. */
function imagensDaPagina(pdf: PDFDocument): PDFDict[] {
  const recursos = pdf.getPage(0).node.Resources();
  const xobjetos = recursos?.lookupMaybe(PDFName.of('XObject'), PDFDict);
  if (!xobjetos) return [];
  return xobjetos.keys().map((chave) => (pdf.context.lookup(xobjetos.get(chave)) as PDFRawStream).dict);
}

describe('recibo: o PDF desenhado com o pdf-lib de verdade (door 4)', () => {
  it.each([
    ['sem assinatura', null],
    ['com assinatura', TRACO],
  ])('[C55] %s: abre com PDFDocument.load, 1 página A4, só Helvetica e Helvetica-Bold, sem fonte embutida', async (_caso, assinatura) => {
    const pdf = await PDFDocument.load(await desenhar(ANA, MARIA, assinatura));
    expect(pdf.getPageCount()).toBe(1);
    const { width, height } = pdf.getPage(0).getSize();
    expect(width).toBeCloseTo(595.28, 2);
    expect(height).toBeCloseTo(841.89, 2);

    const fontes = new Set<string>();
    let comArquivoDeFonte = 0;
    for (const [, objeto] of pdf.context.enumerateIndirectObjects()) {
      const dicionario = objeto instanceof PDFDict ? objeto : 'dict' in objeto ? (objeto as { dict: PDFDict }).dict : null;
      if (!(dicionario instanceof PDFDict)) continue;
      if (dicionario.get(PDFName.of('Type')) === PDFName.of('Font')) fontes.add(String(dicionario.get(PDFName.of('BaseFont'))));
      for (const chave of ['FontFile', 'FontFile2', 'FontFile3', 'FontDescriptor']) {
        if (dicionario.has(PDFName.of(chave))) comArquivoDeFonte++;
      }
    }
    expect([...fontes].sort()).toEqual(['/Helvetica', '/Helvetica-Bold']);
    expect(comArquivoDeFonte).toBe(0);
  });

  it('[C55] o texto do exemplo está no PDF: "Recibo nº 7", "R$ 350,91" e a frase final', async () => {
    const textos = (await textosDoPdf(await desenhar()))[0].map((t) => t.texto);
    expect(textos).toContain('Recibo nº 7');
    expect(textos).toContain('R$ 350,91');
    expect(textos).toContain('Para clareza, firmo o presente recibo.');
    expect(textos).toContain('Ana Paula Ribeiro');
  });

  it('[C64] com todos os textos nos limites, sem espaço, o PDF real tem 1 página', async () => {
    const r = (n: number) => 'W'.repeat(n);
    const bytes = await desenhar(
      { ...ANA, nome: r(80), email: r(120), endereco: r(150) },
      {
        ...MARIA,
        numero: 999999,
        pagador: { ...MARIA.pagador, nome: r(80), endereco: r(150) },
        valorCentavos: 999_999_999,
        referente: r(200),
        cidade: r(60),
        observacoes: r(300),
        assinante: r(80),
      },
      { ...TRACO, largura: 400, altura: 200 },
    );
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  it('[C68] com o PNG transparente da assinatura, a página tem uma imagem, com o canal de transparência (SMask)', async () => {
    const pdf = await PDFDocument.load(await desenhar(ANA, MARIA, TRACO));
    const imagens = imagensDaPagina(pdf);
    expect(imagens).toHaveLength(1);
    expect(imagens[0].get(PDFName.of('Subtype'))).toBe(PDFName.of('Image'));
    const mascara = pdf.context.lookup(imagens[0].get(PDFName.of('SMask'))) as PDFRawStream;
    expect(mascara).toBeInstanceOf(PDFRawStream);
    expect(mascara.dict.get(PDFName.of('ColorSpace'))).toBe(PDFName.of('DeviceGray'));
    expect(String(mascara.dict.get(PDFName.of('Width')))).toBe('60');
  });

  it('[C68] sem assinatura (e sem logo) a página não tem imagem', async () => {
    const pdf = await PDFDocument.load(await desenhar(ANA, MARIA, null));
    expect(imagensDaPagina(pdf)).toHaveLength(0);
  });

  it('[C68] uma assinatura que o pdf-lib não abre não impede o PDF: ele sai sem ela', async () => {
    const pdf = await PDFDocument.load(await desenhar(ANA, MARIA, { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', largura: 60, altura: 20 }));
    expect(pdf.getPageCount()).toBe(1);
    expect(imagensDaPagina(pdf)).toHaveLength(0);
  });

  it('[C69] o desenho não falha com emoji nos 6 campos, e o PDF traz o texto sem ele', async () => {
    const emoji = 'Ateliê 🎉 da Ana';
    const bytes = await desenhar(
      { ...ANA, nome: emoji },
      {
        ...MARIA,
        pagador: { ...MARIA.pagador, nome: emoji },
        referente: emoji,
        observacoes: emoji,
        cidade: emoji,
        assinante: emoji,
      },
    );
    const textos = (await textosDoPdf(bytes))[0].map((t) => t.texto);
    expect(textos).toContain('Ateliê  da Ana');
    expect(textos.join(' ')).not.toContain('🎉');
    expect(textos).toContain('Observações:');
  });

  it('[C70] o rodapé traz "Feito grátis com Unum People Tools · tools.unumpeople.com.br" à esquerda e "Página 1 de 1" à direita', async () => {
    const textos = (await textosDoPdf(await desenhar()))[0];
    const rodape = textos.find((t) => t.texto === 'Feito grátis com Unum People Tools · tools.unumpeople.com.br');
    const pagina = textos.find((t) => t.texto === 'Página 1 de 1');
    expect(rodape?.x).toBeCloseTo(40, 1);
    expect(pagina!.x).toBeGreaterThan(400);
    expect(pagina!.y).toBeCloseTo(rodape!.y, 2);
    expect(rodape!.y).toBeLessThan(60);
  });
});
