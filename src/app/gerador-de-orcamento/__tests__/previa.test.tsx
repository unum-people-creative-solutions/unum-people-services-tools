import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreviaDoDocumento } from '@/components/documentos/PreviaDoDocumento';
import { documentoDoOrcamento } from '@/utils/orcamento/documento';
import { montarPaginas } from '@/utils/documentos/layout';
import { lerNegocioDoTexto } from '@/utils/documentos/negocio';
import { lerOrcamentoDoTexto } from '@/utils/orcamento/armazenamento';
import { medidorDaHelvetica, textosDa } from '@/test/pdf';
import { abrir, botao, CHAVE_NEGOCIO, CHAVE_ORCAMENTO, clicar, fixarHoje, guardar, LOGO, NEGOCIO_DA_ANA, ORCAMENTO_DA_MARIA } from '@/test/orcamento';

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

const area = () => screen.getByRole('region', { name: 'Seu orçamento' });
const previa = () => screen.getByLabelText('Prévia do orçamento');
const pronto = () => {
  guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
  guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA);
};

const textosDaPrevia = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('[data-texto]')).map((e) => e.textContent);

describe('orcamento: a prévia mostra o conteúdo do PDF (S3 AC 1)', () => {
  const completo = () =>
    documentoDoOrcamento(lerNegocioDoTexto(JSON.stringify(NEGOCIO_DA_ANA)), lerOrcamentoDoTexto(JSON.stringify(ORCAMENTO_DA_MARIA), '2026-12-19'));
  const simples = () =>
    documentoDoOrcamento(
      lerNegocioDoTexto(JSON.stringify({ nome: 'Ana' })),
      lerOrcamentoDoTexto(
        JSON.stringify({
          cliente: { nome: 'Maria' },
          itens: [{ descricao: 'Conserto', quantidade: 1, valorCentavos: 5000 }],
          formas: [],
          emissao: '2026-12-19',
        }),
        '2026-12-19',
      ),
    );

  it.each([
    ['o exemplo', completo],
    ['um orçamento sem os opcionais', simples],
  ])('[C85] com %s, o texto da prévia é o do layout do PDF, na mesma ordem', async (_nome, fazer) => {
    const medir = await medidorDaHelvetica();
    const documento = fazer();
    const { container } = render(<PreviaDoDocumento documento={documento} rotulo="Prévia do orçamento" medir={medir} />);
    const doLayout = montarPaginas(documento, medir).flatMap((pagina) => textosDa(pagina).map((t) => t.texto));
    expect(textosDaPrevia(container)).toEqual(doLayout);
    expect(doLayout.length).toBeGreaterThan(10);
  });
});

describe('orcamento: a área "Seu orçamento" (S3 AC 1)', () => {
  it('[C86] traz a prévia e os botões, e embaixo "Novo orçamento" e "Apagar tudo deste aparelho", nessa ordem', () => {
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
      dentro.getByRole('button', { name: 'Novo orçamento' }),
      dentro.getByRole('button', { name: 'Apagar tudo deste aparelho' }),
    ];
    expect(ordem.every((e) => area().contains(e))).toBe(true);
    for (let i = 1; i < ordem.length; i++) {
      expect(ordem[i - 1].compareDocumentPosition(ordem[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('[C86] sem o orçamento pronto não há prévia, só o que falta', () => {
    abrir();
    expect(screen.queryByLabelText('Prévia do orçamento')).toBeNull();
    expect(area()).toHaveTextContent('Para gerar o PDF, falta:');
  });

  it('[C7] "Tirar logo" tira o logo da prévia', () => {
    pronto();
    abrir();
    expect(previa().querySelector('img')).toHaveAttribute('src', LOGO.dataUrl);
    clicar('Editar');
    clicar('Tirar logo');
    expect(previa().querySelector('img')).toBeNull();
    expect(botao('Escolher logo (opcional)')).toBeInTheDocument();
  });

  it('[C90] a área vem depois do bloco "Condições" no documento', () => {
    pronto();
    abrir();
    const condicoes = screen.getByRole('region', { name: 'Condições' });
    expect(condicoes.compareDocumentPosition(area()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // e os blocos 1 a 3 antes dela
    for (const nome of ['Seu negócio', 'Para quem é', 'O que você vai fazer ou vender']) {
      const bloco = screen.getByRole('region', { name: nome });
      expect(bloco.compareDocumentPosition(area()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});

describe('orcamento: a barra do resultado (S3 AC 3)', () => {
  it('[C91] mostra "Total" e o total enquanto a área está fora da tela, leva até ela e some quando ela aparece', () => {
    pronto();
    const rolar = vi.fn();
    Element.prototype.scrollIntoView = rolar;
    abrir();
    areaVisivel(false);
    const barra = document.querySelector('.fixed') as HTMLElement;
    expect(within(barra).getByText('Total')).toBeInTheDocument();
    expect(within(barra).getByText('R$ 350,91')).toBeInTheDocument();
    expect(observadores.some((o) => o.observados.includes(area()))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Ver resultado/ }));
    expect(rolar).toHaveBeenCalledTimes(1);
    expect(rolar.mock.instances[0]).toBe(area());
    areaVisivel(true);
    expect(screen.queryByRole('button', { name: /Ver resultado/ })).toBeNull();
  });

  it.each([
    ['um item vazio', [{ descricao: '', quantidade: 1, valorCentavos: 0 }], 'Falta pouco'],
    ['um item com descrição e valor 0', [{ descricao: 'Conserto', quantidade: 1, valorCentavos: 0 }], 'Falta pouco'],
    ['um item com valor e sem descrição', [{ descricao: '', quantidade: 1, valorCentavos: 5000 }], 'R$ 50,00'],
    ['um item completo', [{ descricao: 'Conserto', quantidade: 2, valorCentavos: 5000 }], 'R$ 100,00'],
  ])('[C92] com %s a barra mostra %s', (_nome, itens, esperado) => {
    guardar(CHAVE_ORCAMENTO, { ...ORCAMENTO_DA_MARIA, itens, desconto: { tipo: 'reais', valor: 0 } });
    abrir();
    areaVisivel(false);
    const valor = document.querySelector('.fixed strong') as HTMLElement;
    expect(valor).toHaveTextContent(esperado);
    if (esperado === 'Falta pouco') expect(valor).not.toHaveTextContent('R$');
  });
});
