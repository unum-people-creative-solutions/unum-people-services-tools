import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreviaDoDocumento } from '@/components/documentos/PreviaDoDocumento';
import { montarPaginas } from '@/utils/documentos/layout';
import { lerNegocioDoTexto } from '@/utils/documentos/negocio';
import { documentoDoRecibo } from '@/utils/recibo/documento';
import { lerReciboDoTexto } from '@/utils/recibo/armazenamento';
import { medidorDaHelvetica, textosDa } from '@/test/pdf';
import { canvasQueAnota, quadroDaAssinatura, traco } from '@/test/quadro';
import { CHAVE_NEGOCIO, digitarESair, fixarHoje, guardar, NEGOCIO_DA_ANA } from '@/test/orcamento';
import { abrir, CHAVE_RECIBO, RECIBO_DO_EXEMPLO } from '@/test/recibo';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
// O desenho do PDF não é o assunto aqui: a tela da prévia e da barra.
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn(() => new Promise(() => undefined)) }));

type Entrada = { isIntersecting: boolean };
let observadores: Array<{ callback: (e: Entrada[]) => void; observados: Element[] }> = [];
class IntersectionObserverFalso {
  private registro: { callback: (e: Entrada[]) => void; observados: Element[] };
  constructor(callback: (e: Entrada[]) => void) {
    this.registro = { callback, observados: [] };
    observadores.push(this.registro);
  }
  observe = (el: Element) => this.registro.observados.push(el);
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = () => [];
}
const areaVisivel = (visivel: boolean) =>
  act(() => observadores.forEach((o) => o.callback([{ isIntersecting: visivel }])));

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
  observadores = [];
  vi.stubGlobal('IntersectionObserver', IntersectionObserverFalso);
  Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: () => true });
  Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: vi.fn() });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'canShare');
  Reflect.deleteProperty(navigator, 'share');
});

const area = () => screen.getByRole('region', { name: 'Seu recibo' });
const previa = () => screen.getByLabelText('Prévia do recibo');
// A barra é achada pelo botão "Ver resultado": o pai dele traz só o rótulo, o valor e o botão.
const barraDoResultado = () => screen.getByRole('button', { name: /Ver resultado/ }).parentElement as HTMLElement;
// O valor vem logo depois do rótulo "Valor".
const valorDaBarra = () => within(barraDoResultado()).getByText('Valor').nextElementSibling as HTMLElement;
const pronto = (parte: Record<string, unknown> = {}) => {
  guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
  guardar(CHAVE_RECIBO, { ...RECIBO_DO_EXEMPLO, ...parte });
};
const ASSINATURA = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', largura: 300, altura: 150 };

const textosDaPrevia = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('[data-texto]')).map((e) => e.textContent);

describe('recibo: a prévia mostra o conteúdo do PDF (S3 AC 1)', () => {
  const completo = () =>
    documentoDoRecibo(
      lerNegocioDoTexto(JSON.stringify(NEGOCIO_DA_ANA)),
      lerReciboDoTexto(JSON.stringify(RECIBO_DO_EXEMPLO), '2026-12-19'),
      ASSINATURA,
    );
  const simples = () =>
    documentoDoRecibo(
      lerNegocioDoTexto(JSON.stringify({ nome: 'Ana' })),
      lerReciboDoTexto(
        JSON.stringify({
          pagador: { nome: 'Maria' },
          valorCentavos: 5000,
          referente: 'Conserto',
          data: '2026-12-19',
          cidade: '',
          observacoes: '',
          assinante: '',
        }),
        '2026-12-19',
      ),
      null,
    );

  it.each([
    ['o exemplo', completo],
    ['um recibo sem os opcionais', simples],
  ])('[C86] com %s, o texto da prévia é o do layout do PDF, na mesma ordem', async (_nome, fazer) => {
    const medir = await medidorDaHelvetica();
    const documento = fazer();
    const { container } = render(<PreviaDoDocumento documento={documento} rotulo="Prévia do recibo" medir={medir} />);
    const doLayout = montarPaginas(documento, medir).flatMap((pagina) => textosDa(pagina).map((t) => t.texto));
    expect(textosDaPrevia(container)).toEqual(doLayout);
    expect(doLayout.length).toBeGreaterThan(8);
    expect(doLayout).toContain(documento.destaque?.valor);
  });

  it('[C86] a prévia traz a imagem da assinatura quando há', async () => {
    const medir = await medidorDaHelvetica();
    const { container, rerender } = render(<PreviaDoDocumento documento={completo()} rotulo="Prévia do recibo" medir={medir} />);
    expect(Array.from(container.querySelectorAll('img')).map((i) => i.getAttribute('src'))).toContain(ASSINATURA.dataUrl);
    rerender(<PreviaDoDocumento documento={simples()} rotulo="Prévia do recibo" medir={medir} />);
    expect(container.querySelector('img')).toBeNull();
  });

  it('[C86] na página pronta a prévia mostra o recibo, com o logo e o valor em destaque, sem a seção "Para:"', () => {
    pronto();
    abrir();
    const textos = textosDaPrevia(previa());
    expect(textos).toContain('Valor recebido');
    expect(textos).toContain('R$ 350,91');
    expect(textos.some((t) => t?.startsWith('Para:'))).toBe(false);
    expect(previa().querySelector('img')).toHaveAttribute('src', NEGOCIO_DA_ANA.logo.dataUrl);
  });

  it('[C86] a assinatura desenhada entra na prévia e "Limpar" a tira (C29, C30 e C37 na prévia)', () => {
    canvasQueAnota();
    pronto();
    abrir();
    expect(previa().querySelectorAll('img')).toHaveLength(1);
    traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);
    expect(previa().querySelectorAll('img')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(previa().querySelectorAll('img')).toHaveLength(1);
  });

  it('[C86] a prévia acompanha o que a pessoa muda no formulário', () => {
    pronto();
    abrir();
    digitarESair('Valor recebido', '1.234,56');
    expect(textosDaPrevia(previa())).toContain('R$ 1.234,56');
  });

  it('[C86] sem o recibo pronto não há prévia, só o que falta', () => {
    abrir();
    expect(screen.queryByLabelText('Prévia do recibo')).toBeNull();
    expect(area()).toHaveTextContent('Para gerar o PDF, falta:');
  });
});

describe('recibo: a área "Seu recibo" (S3 AC 1 e AC 2)', () => {
  it('[C87] traz a prévia e os botões, e embaixo "Novo recibo" e "Apagar tudo deste aparelho", nessa ordem', () => {
    pronto();
    abrir();
    const dentro = within(area());
    // O PDF ainda está sendo desenhado: os dois botões de PDF dizem "Preparando o PDF…".
    const [compartilhar, baixar, ...resto] = dentro.getAllByRole('button', { name: /^(Compartilhar PDF|Baixar PDF|Preparando o PDF…)$/ });
    expect(resto).toHaveLength(0);
    const ordem = [
      previa(),
      compartilhar,
      baixar,
      dentro.getByRole('button', { name: 'Mandar resumo no WhatsApp' }),
      dentro.getByRole('button', { name: 'Novo recibo' }),
      dentro.getByRole('button', { name: 'Apagar tudo deste aparelho' }),
    ];
    expect(ordem.every((e) => area().contains(e))).toBe(true);
    for (let i = 1; i < ordem.length; i++) {
      expect(ordem[i - 1].compareDocumentPosition(ordem[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('[C87] onde não se compartilha arquivo, a área não tem "Compartilhar PDF"', () => {
    Reflect.deleteProperty(navigator, 'canShare');
    pronto();
    abrir();
    expect(within(area()).queryByRole('button', { name: /Compartilhar PDF/ })).toBeNull();
    expect(within(area()).getByRole('button', { name: /^(Baixar PDF|Preparando o PDF…)$/ })).toBeInTheDocument();
  });

  it('[C90] a área vem depois do bloco "Assinatura" no documento, e os blocos 1 a 3 antes dela', () => {
    pronto();
    abrir();
    for (const nome of ['Seu negócio', 'Quem pagou', 'O pagamento', 'Assinatura']) {
      const bloco = screen.getByRole('region', { name: nome });
      expect(bloco.compareDocumentPosition(area()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});

describe('recibo: a barra do resultado (S3 AC 3)', () => {
  it('[C91] mostra "Valor" e o valor enquanto a área está fora da tela, leva até ela e some quando ela aparece', () => {
    pronto();
    const rolar = vi.fn();
    Element.prototype.scrollIntoView = rolar;
    abrir();
    areaVisivel(false);
    const barra = barraDoResultado();
    expect(within(barra).getByText('Valor')).toBeInTheDocument();
    expect(within(barra).getByText('R$ 350,91')).toBeInTheDocument();
    expect(observadores.some((o) => o.observados.includes(area()))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Ver resultado/ }));
    expect(rolar).toHaveBeenCalledTimes(1);
    expect(rolar.mock.instances[0]).toBe(area());
    areaVisivel(true);
    expect(screen.queryByRole('button', { name: /Ver resultado/ })).toBeNull();
  });

  it.each([
    ['o valor vazio', 0, 'Falta pouco'],
    ['R$ 0,00', 0, 'Falta pouco'],
    ['R$ 0,01', 1, 'R$ 0,01'],
    ['R$ 350,91', 35091, 'R$ 350,91'],
  ])('[C92] com %s a barra mostra %s', (_nome, centavos, esperado) => {
    pronto({ valorCentavos: centavos });
    abrir();
    areaVisivel(false);
    const valor = valorDaBarra();
    expect(valor).toHaveTextContent(esperado);
    if (esperado === 'Falta pouco') expect(valor).not.toHaveTextContent('R$');
  });

  it('[C92] a barra acompanha o campo "Valor recebido"', () => {
    abrir();
    areaVisivel(false);
    const valor = () => valorDaBarra().textContent;
    expect(valor()).toBe('Falta pouco');
    digitarESair('Valor recebido', '12,50');
    expect(valor()).toBe('R$ 12,50');
    digitarESair('Valor recebido', '0,00');
    expect(valor()).toBe('Falta pouco');
  });
});
