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

  // Uma imagem (o logo, a assinatura) que o `pdf-lib` não abre não impede o PDF: ele sai sem ela, e o texto
  // toma o lugar do logo.
  const imagens = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>>>();
  const embutir = async (dataUrl: string) => {
    try {
      if (!imagens.has(dataUrl)) imagens.set(dataUrl, await pdf.embedPng(dataUrl));
      return true;
    } catch {
      return false;
    }
  };
  let paraMontar = documento;
  if (documento.negocio.logo && !(await embutir(documento.negocio.logo.dataUrl))) {
    paraMontar = { ...paraMontar, negocio: { ...paraMontar.negocio, logo: null } };
  }
  if (paraMontar.assinatura?.imagem && !(await embutir(paraMontar.assinatura.imagem.dataUrl))) {
    paraMontar = { ...paraMontar, assinatura: { ...paraMontar.assinatura, imagem: null } };
  }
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
      } else if (e.tipo === 'moldura') {
        const { largura: l, altura: a, raio: r } = e;
        // No caminho SVG o y desce a partir do canto de cima à esquerda.
        const caminho = `M ${r} 0 H ${l - r} A ${r} ${r} 0 0 1 ${l} ${r} V ${a - r} A ${r} ${r} 0 0 1 ${l - r} ${a} H ${r} A ${r} ${r} 0 0 1 0 ${a - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
        pagina.drawSvgPath(caminho, { x: e.x, y: ALTURA_DA_PAGINA - e.y, borderColor: rgb(...corDoHex(e.cor)), borderWidth: e.espessura });
      } else {
        const imagem = imagens.get(e.dataUrl);
        if (imagem) pagina.drawImage(imagem, { x: e.x, y: ALTURA_DA_PAGINA - e.y - e.altura, width: e.largura, height: e.altura });
      }
    }
  }
  return pdf.save();
}
