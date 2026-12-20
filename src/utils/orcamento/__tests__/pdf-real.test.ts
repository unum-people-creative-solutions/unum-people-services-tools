import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { desenharPdf } from '@/utils/documentos/pdf';
import type { Negocio } from '@/utils/documentos/negocio';
import { orcamentoPadrao, type Orcamento } from '@/utils/orcamento/armazenamento';
import { documentoDoOrcamento } from '@/utils/orcamento/documento';
import { textosDoPdf } from '@/test/pdf';

const ANA: Negocio = {
  nome: 'Ateliê da Ana',
  documento: '12345678000190',
  telefone: '11987654321',
  email: 'ana@ateliedaana.com.br',
  endereco: 'Rua das Flores, 120 - Vila Mariana, São Paulo - SP',
  pix: 'ana@ateliedaana.com.br',
  logo: null,
};
const MARIA: Orcamento = {
  ...orcamentoPadrao('2026-12-19'),
  numero: 12,
  cliente: { nome: 'Maria José Souza', telefone: '11912345678', documento: '', endereco: '' },
  itens: [
    { descricao: 'Cortina de linho sob medida, 2,80 m × 2,60 m', quantidade: 2, valorCentavos: 15000 },
    { descricao: 'Instalação do trilho', quantidade: 1, valorCentavos: 8990 },
  ],
  desconto: { tipo: 'percentual', valor: 10 },
  formas: ['pix', 'credito'],
  condicoes: '50% na aprovação e 50% na entrega',
  prazo: '10 dias úteis depois da aprovação',
};

/** Um PNG de 2 × 1 de verdade, para o logo. */
const PNG_2X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGM4kWL0n0tE7j8AEMsDmRmyKjMAAAAASUVORK5CYII=';

const desenhar = (negocio: Negocio = ANA, orcamento: Orcamento = MARIA) => desenharPdf(documentoDoOrcamento(negocio, orcamento));

describe('orcamento: o PDF desenhado com o pdf-lib de verdade (door 4)', () => {
  it('[C55] abre com PDFDocument.load, tem 1 página A4 em pé e só Helvetica e Helvetica-Bold, sem fonte embutida', async () => {
    const pdf = await PDFDocument.load(await desenhar({ ...ANA, logo: { dataUrl: PNG_2X1, largura: 2, altura: 1 } }));
    expect(pdf.getPageCount()).toBe(1);
    const { width, height } = pdf.getPage(0).getSize();
    expect(width).toBeCloseTo(595.28, 2);
    expect(height).toBeCloseTo(841.89, 2);

    const fontes = new Set<string>();
    let comArquivoDeFonte = 0;
    for (const [, objeto] of pdf.context.enumerateIndirectObjects()) {
      const dicionario = objeto instanceof PDFDict ? objeto : 'dict' in objeto ? (objeto as { dict: PDFDict }).dict : null;
      if (!(dicionario instanceof PDFDict)) continue;
      if (dicionario.get(PDFName.of('Type')) === PDFName.of('Font')) {
        fontes.add(String(dicionario.get(PDFName.of('BaseFont'))));
      }
      for (const chave of ['FontFile', 'FontFile2', 'FontFile3', 'FontDescriptor']) {
        if (dicionario.has(PDFName.of(chave))) comArquivoDeFonte++;
      }
    }
    expect([...fontes].sort()).toEqual(['/Helvetica', '/Helvetica-Bold']);
    expect(comArquivoDeFonte).toBe(0);
  });

  it('[C55] o texto do exemplo está no PDF: "Orçamento nº 12" e "R$ 350,91"', async () => {
    const textos = (await textosDoPdf(await desenhar()))[0].map((t) => t.texto);
    expect(textos).toContain('Orçamento nº 12');
    expect(textos).toContain('R$ 350,91');
  });

  it('[C65] o desenho não falha com emoji nos 6 campos, e o PDF traz o texto sem ele', async () => {
    const emoji = 'Ateliê 🎉 da Ana';
    const bytes = await desenhar(
      { ...ANA, nome: emoji },
      {
        ...MARIA,
        cliente: { ...MARIA.cliente, nome: emoji },
        itens: [{ descricao: emoji, quantidade: 1, valorCentavos: 100 }],
        condicoes: emoji,
        prazo: emoji,
        observacoes: emoji,
      },
    );
    const textos = (await textosDoPdf(bytes)).flat().map((t) => t.texto);
    expect(textos).toContain('Ateliê  da Ana');
    expect(textos.join('\n')).not.toContain('🎉');
  });

  it('[C68] cada uma das 3 páginas tem "Página x de y" à direita e "Feito grátis com Unum People Tools · tools.unumpeople.com.br" à esquerda', async () => {
    const itens = Array.from({ length: 50 }, (_, i) => ({
      descricao: `Item ${i + 1} do orçamento`,
      quantidade: 1,
      valorCentavos: 1000,
    }));
    const paginas = await textosDoPdf(await desenhar(ANA, { ...MARIA, itens }));
    expect(paginas).toHaveLength(3);
    paginas.forEach((textos, i) => {
      const pagina = textos.find((t) => t.texto === `Página ${i + 1} de 3`);
      const feito = textos.find((t) => t.texto === 'Feito grátis com Unum People Tools · tools.unumpeople.com.br');
      expect(pagina, `página ${i + 1}`).toBeDefined();
      expect(feito, `página ${i + 1}`).toBeDefined();
      expect(feito!.x).toBeCloseTo(40, 1);
      expect(pagina!.x).toBeGreaterThan(595.28 / 2);
      // O rodapé fica embaixo: abaixo de todo o resto da página (no PDF, y cresce para cima).
      const resto = textos.filter((t) => t !== pagina && t !== feito);
      expect(Math.max(feito!.y, pagina!.y)).toBeLessThan(Math.min(...resto.map((t) => t.y)));
    });
  });
});
