// Apoio dos testes do PDF do orçamento: a medida da Helvetica de verdade (a do `pdf-lib`), as linhas de uma
// página do layout e a leitura do texto de um PDF já desenhado. Só os testes importam o `pdf-lib` assim.
import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream, StandardFonts } from 'pdf-lib';
import type { Elemento, Medidor, Pagina } from '@/utils/documentos/layout';

/** A medida do texto com as fontes do próprio PDF, como no desenho. */
export async function medidorDaHelvetica(): Promise<Medidor> {
  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);
  return (texto, tamanho, ehNegrito) => (ehNegrito ? negrito : normal).widthOfTextAtSize(texto, tamanho);
}

export type Texto = Extract<Elemento, { tipo: 'texto' }>;

export const textosDa = (pagina: Pagina): Texto[] =>
  pagina.elementos.filter((e): e is Texto => e.tipo === 'texto');

/** A caixa de um texto: do topo das maiúsculas (0,75 do corpo acima da base) ao fim das descendentes (0,25 abaixo). */
export const caixaDoTexto = (t: Texto) => ({
  esquerda: t.x,
  direita: t.x + t.largura,
  topo: t.y - t.tamanho * 0.75,
  base: t.y + t.tamanho * 0.25,
});

/** As linhas da página, de cima para baixo: os textos da mesma base, da esquerda para a direita, com um espaço. */
export function linhas(pagina: Pagina): string[] {
  const grupos: { y: number; textos: Texto[] }[] = [];
  for (const t of [...textosDa(pagina)].sort((a, b) => a.y - b.y)) {
    const grupo = grupos.find((g) => Math.abs(g.y - t.y) < 1);
    if (grupo) grupo.textos.push(t);
    else grupos.push({ y: t.y, textos: [t] });
  }
  return grupos.map((g) => [...g.textos].sort((a, b) => a.x - b.x).map((t) => t.texto).join(' '));
}

/** O texto com essa escrita exata na página (o primeiro, de cima para baixo). */
export const acharTexto = (pagina: Pagina, texto: string) => {
  const achado = [...textosDa(pagina)].sort((a, b) => a.y - b.y).find((t) => t.texto === texto);
  if (!achado) throw new Error(`Sem o texto "${texto}" na página: ${JSON.stringify(linhas(pagina))}`);
  return achado;
};

// WinAnsi (PDF 1.7, anexo D): de 0x20 a 0x7E e de 0xA0 a 0xFF é o Latin-1; de 0x80 a 0x9F, esta tabela.
const WIN_ANSI_80_9F: Record<number, string> = {
  0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š',
  0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—',
  0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ',
};
const deWinAnsi = (hex: string) =>
  (hex.match(/../g) ?? []).map((par) => {
    const codigo = parseInt(par, 16);
    return WIN_ANSI_80_9F[codigo] ?? String.fromCharCode(codigo);
  }).join('');

export interface TextoDoPdf {
  texto: string;
  /** A base do texto, em pontos, a partir do canto de baixo à esquerda (o sistema do PDF). */
  x: number;
  y: number;
}

/** Cada página de um PDF desenhado, com os textos que ela mostra (`Tj`) e onde cada um começa (`Tm`). */
export async function textosDoPdf(bytes: Uint8Array): Promise<TextoDoPdf[][]> {
  const pdf = await PDFDocument.load(bytes);
  return pdf.getPages().map((pagina) => {
    const conteudo = pagina.node.Contents();
    const fluxos = conteudo instanceof PDFArray ? conteudo.asArray().map((ref) => pdf.context.lookup(ref)) : [conteudo];
    const operadores = fluxos
      .map((fluxo) => new TextDecoder('latin1').decode(decodePDFRawStream(fluxo as PDFRawStream).decode()))
      .join('\n');
    const textos: TextoDoPdf[] = [];
    let x = 0;
    let y = 0;
    for (const achado of operadores.matchAll(/(-?[\d.]+) (-?[\d.]+) Tm|<([0-9A-Fa-f]*)> Tj/g)) {
      if (achado[3] === undefined) {
        x = Number(achado[1]);
        y = Number(achado[2]);
      } else {
        textos.push({ texto: deWinAnsi(achado[3]), x, y });
      }
    }
    return textos;
  });
}
