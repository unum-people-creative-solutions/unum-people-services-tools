// Desenha o PDF do documento (door 3 e door 4). O `pdf-lib` só é carregado aqui, por `import()`, na hora do
// primeiro desenho: quem abre a página e não chega a um documento pronto não baixa a biblioteca.

import type { DocumentoParaPdf } from './documento';
import { tituloComNumero } from './documento';
import { ALTURA_DA_PAGINA, LARGURA_DA_PAGINA, montarPaginas } from './layout';

const corDoHex = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** Os bytes do PDF: A4, Helvetica e Helvetica-Bold do próprio PDF, sem fonte embutida. */
export async function desenharPdf(documento: DocumentoParaPdf): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  pdf.setTitle(tituloComNumero(documento));
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Um logo que o `pdf-lib` não abre não impede o PDF: ele sai sem o logo, e o texto toma o lugar.
  let logo: Awaited<ReturnType<typeof pdf.embedPng>> | null = null;
  if (documento.negocio.logo) {
    try {
      logo = await pdf.embedPng(documento.negocio.logo.dataUrl);
    } catch {
      logo = null;
    }
  }
  const paraMontar = logo ? documento : { ...documento, negocio: { ...documento.negocio, logo: null } };
  const paginas = montarPaginas(paraMontar, (texto, tamanho, ehNegrito) =>
    (ehNegrito ? negrito : normal).widthOfTextAtSize(texto, tamanho),
  );

  for (const { elementos } of paginas) {
    const pagina = pdf.addPage([LARGURA_DA_PAGINA, ALTURA_DA_PAGINA]);
    for (const e of elementos) {
      if (e.tipo === 'texto') {
        pagina.drawText(e.texto, {
          x: e.x,
          y: ALTURA_DA_PAGINA - e.y,
          size: e.tamanho,
          font: e.negrito ? negrito : normal,
          color: rgb(...corDoHex(e.cor)),
        });
      } else if (e.tipo === 'linha') {
        pagina.drawLine({
          start: { x: e.x1, y: ALTURA_DA_PAGINA - e.y1 },
          end: { x: e.x2, y: ALTURA_DA_PAGINA - e.y2 },
          thickness: e.espessura,
          color: rgb(...corDoHex(e.cor)),
        });
      } else if (logo) {
        pagina.drawImage(logo, { x: e.x, y: ALTURA_DA_PAGINA - e.y - e.altura, width: e.largura, height: e.altura });
      }
    }
  }
  return pdf.save();
}
