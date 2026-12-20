import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { desenharPdf } from '@/utils/documentos/pdf';
import { baixarArquivo } from '@/utils/qr/arquivo';
import {
  abrir,
  CHAVE_NEGOCIO,
  CHAVE_ORCAMENTO,
  descricao,
  digitar,
  digitarESair,
  guardar,
  NEGOCIO_DA_ANA,
  ORCAMENTO_DA_MARIA,
  valorUnitario,
} from '@/test/orcamento';
import { desligarMedicao, enviados, ligarMedicao } from '@/test/medicao';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

// O desenho e o download são trocados por espiões: aqui se prova a tela, o tempo e os toques. O PDF de
// verdade é provado em `utils/orcamento/__tests__/pdf-real.test.ts` e em `pdf-de-verdade.test.tsx`.
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn() }));
vi.mock('@/utils/qr/arquivo', async (original) => ({
  ...(await original<typeof import('@/utils/qr/arquivo')>()),
  baixarArquivo: vi.fn(),
}));

const BYTES = new Uint8Array([37, 80, 68, 70, 45]);
const RESUMO =
  'Olá, Maria! Segue o orçamento nº 12 de Ateliê da Ana.\nTotal: R$ 350,91\nVálido até 03/01/2027.\nPara aprovar, é só responder esta mensagem.';
const NOME_DO_ARQUIVO = 'orcamento-12-maria-jose-souza.pdf';
const ERRO_AO_COMPARTILHAR = 'Não deu para compartilhar. Use Baixar PDF.';
const ERRO_AO_GERAR = 'Não deu para gerar o PDF. Tente de novo.';
const PREPARANDO = 'Preparando o PDF…';

/** Uma promessa que o teste resolve ou rejeita quando quiser. */
function adiada<T>() {
  let resolver!: (valor: T) => void;
  let rejeitar!: (erro: unknown) => void;
  const promessa = new Promise<T>((res, rej) => {
    resolver = res;
    rejeitar = rej;
  });
  return { promessa, resolver, rejeitar };
}

const share = vi.fn<(dados: ShareData) => Promise<void>>();
const canShare = vi.fn<(dados?: ShareData) => boolean>();
function comCompartilhar(pode: boolean | 'lanca' | 'sem' = true) {
  if (pode !== 'sem') {
    canShare.mockImplementation(() => {
      if (pode === 'lanca') throw new TypeError('não sei');
      return pode;
    });
    Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: canShare });
  }
  Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: share });
}

/** Relógio e temporizadores falsos: 19/12/2026, e o tempo só anda quando o teste manda. */
function relogio() {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(2026, 11, 19, 10, 0, 0));
}
const andar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
/** Deixa as promessas resolvidas chegarem à tela. */
const assentar = () => andar(0);

const comOrcamentoPronto = (parte: Record<string, unknown> = {}) => {
  guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
  guardar(CHAVE_ORCAMENTO, { ...ORCAMENTO_DA_MARIA, ...parte });
};
const area = () => screen.getByRole('region', { name: 'Seu orçamento' });
const botaoDaArea = (nome: string) => within(area()).getByRole('button', { name: nome }) as HTMLButtonElement;
const tocar = (nome: string) => fireEvent.click(botaoDaArea(nome));
const desenhos = () => vi.mocked(desenharPdf).mock.calls.length;
const arquivoBaixado = () => vi.mocked(baixarArquivo).mock.calls.at(-1) as [File, string] | undefined;

/** Abre a página pronta e espera o PDF sair. */
async function abrirComPdfPronto(parte: Record<string, unknown> = {}) {
  comOrcamentoPronto(parte);
  abrir();
  await andar(600);
}

beforeEach(() => {
  window.localStorage.clear();
  relogio();
  vi.mocked(desenharPdf).mockReset().mockResolvedValue(BYTES);
  vi.mocked(baixarArquivo).mockReset();
  share.mockReset().mockResolvedValue(undefined);
  canShare.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'canShare');
  Reflect.deleteProperty(navigator, 'share');
  desligarMedicao();
});

describe('orcamento: o que falta para o PDF (S2 AC 2)', () => {
  it('[C49] a primeira visita mostra o que falta, separado por vírgulas, e os três botões desabilitados', () => {
    comCompartilhar();
    abrir();
    expect(area()).toHaveTextContent(
      'Para gerar o PDF, falta: o nome do seu negócio, o nome do cliente, um item com descrição e valor',
    );
    expect(botaoDaArea('Compartilhar PDF')).toBeDisabled();
    expect(botaoDaArea('Baixar PDF')).toBeDisabled();
    expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeDisabled();
  });

  it('[C49] item com valor e sem descrição dá "um item com descrição e valor, corrigir os campos marcados"', () => {
    comOrcamentoPronto({ itens: [{ descricao: '', quantidade: 1, valorCentavos: 5000 }] });
    abrir();
    expect(area()).toHaveTextContent('Para gerar o PDF, falta: um item com descrição e valor, corrigir os campos marcados');
    expect(botaoDaArea('Baixar PDF')).toBeDisabled();
    expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeDisabled();
  });

  it('[C49] o que falta acompanha o preenchimento, e some quando o orçamento fica pronto', async () => {
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    expect(area()).toHaveTextContent('Para gerar o PDF, falta: o nome do cliente, um item com descrição e valor');
    digitar('Nome do cliente', 'Maria');
    expect(area()).toHaveTextContent('Para gerar o PDF, falta: um item com descrição e valor');
    digitarESair('E-mail (opcional)', 'ana@');
    fireEvent.change(descricao(1), { target: { value: 'Conserto' } });
    fireEvent.change(valorUnitario(1), { target: { value: '150' } });
    expect(area()).toHaveTextContent('Para gerar o PDF, falta: corrigir os campos marcados');
    digitar('E-mail (opcional)', 'ana@ateliedaana.com.br');
    expect(area()).not.toHaveTextContent('Para gerar o PDF, falta:');
    await andar(600);
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
    expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeEnabled();
  });
});

describe('orcamento: quando o PDF é desenhado (S2 AC 3)', () => {
  it('[C50] aos 599 ms nada foi desenhado e aos 600 ms uma vez', async () => {
    comOrcamentoPronto();
    abrir();
    await andar(599);
    expect(desenhos()).toBe(0);
    await andar(1);
    expect(desenhos()).toBe(1);
    await andar(5000);
    expect(desenhos()).toBe(1);
  });

  it('[C50] uma mudança aos 300 ms recomeça a contagem: um desenho só, aos 900 ms', async () => {
    comOrcamentoPronto();
    abrir();
    await andar(300);
    digitar('Nome do cliente', 'Maria Souza');
    await andar(599);
    expect(desenhos()).toBe(0);
    await andar(1);
    expect(desenhos()).toBe(1);
    await andar(5000);
    expect(desenhos()).toBe(1);
  });

  it('[C50] uma mudança com o PDF pronto desenha de novo 600 ms depois, com o orçamento novo', async () => {
    await abrirComPdfPronto();
    expect(desenhos()).toBe(1);
    digitar('Nome do cliente', 'Joana Prado');
    await andar(599);
    expect(desenhos()).toBe(1);
    await andar(1);
    expect(desenhos()).toBe(2);
    expect(JSON.stringify(vi.mocked(desenharPdf).mock.calls[1][0])).toContain('Joana Prado');
  });

  it('[C51] sem estar pronto nada é desenhado', async () => {
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    await andar(5000);
    expect(desenhos()).toBe(0);
  });

  it('[C51] apagar o nome do cliente aos 300 ms cancela o desenho pendente', async () => {
    comOrcamentoPronto();
    abrir();
    await andar(300);
    digitar('Nome do cliente', '');
    await andar(5000);
    expect(desenhos()).toBe(0);
  });

  it('[C52] enquanto o PDF é desenhado, "Compartilhar PDF" e "Baixar PDF" mostram "Preparando o PDF…" desabilitados', async () => {
    comCompartilhar();
    const desenho = adiada<Uint8Array>();
    vi.mocked(desenharPdf).mockReturnValue(desenho.promessa);
    comOrcamentoPronto();
    abrir();
    const preparando = () => within(area()).getAllByRole('button', { name: PREPARANDO });
    expect(preparando()).toHaveLength(2);
    preparando().forEach((b) => expect(b).toBeDisabled());
    await andar(600);
    expect(desenhos()).toBe(1);
    expect(preparando()).toHaveLength(2);
    preparando().forEach((b) => expect(b).toBeDisabled());
    expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeEnabled();

    await act(async () => desenho.resolver(BYTES));
    expect(within(area()).queryByRole('button', { name: PREPARANDO })).not.toBeInTheDocument();
    expect(botaoDaArea('Compartilhar PDF')).toBeEnabled();
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
  });

  it('[C52] sem compartilhar, só "Baixar PDF" mostra "Preparando o PDF…"', async () => {
    comOrcamentoPronto();
    abrir();
    expect(within(area()).getAllByRole('button', { name: PREPARANDO })).toHaveLength(1);
    await andar(600);
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
  });
});

describe('orcamento: o botão de compartilhar (S2 AC 7)', () => {
  it('[C71] com canShare verdadeiro, "Compartilhar PDF" aparece como botão principal, antes dos outros dois', async () => {
    comCompartilhar(true);
    await abrirComPdfPronto();
    const nomes = within(area()).getAllByRole('button').map((b) => b.textContent);
    expect(nomes.slice(0, 3)).toEqual(['Compartilhar PDF', 'Baixar PDF', 'Mandar resumo no WhatsApp']);
    // O principal é o cheio, e os outros dois são de contorno, com outro fundo.
    expect(botaoDaArea('Compartilhar PDF').className).not.toBe(botaoDaArea('Baixar PDF').className);
    const arquivoPerguntado = canShare.mock.calls[0]?.[0]?.files?.[0];
    expect(arquivoPerguntado?.type).toBe('application/pdf');
  });

  it.each([
    ['canShare falso', false],
    ['sem canShare', 'sem'],
    ['canShare que lança', 'lanca'],
  ] as const)('[C71] com %s não há "Compartilhar PDF", e "Baixar PDF" e "Mandar resumo no WhatsApp" aparecem', async (_caso, pode) => {
    comCompartilhar(pode);
    await abrirComPdfPronto();
    expect(within(area()).queryByRole('button', { name: 'Compartilhar PDF' })).not.toBeInTheDocument();
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
    expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeEnabled();
  });

  it('[C72] o toque chama navigator.share na hora com o PDF, o título e o resumo', async () => {
    comCompartilhar();
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    // O `fireEvent.click` já voltou: nada de espera entre o toque e o `share`.
    expect(share).toHaveBeenCalledTimes(1);
    const dados = share.mock.calls[0][0];
    expect(dados.title).toBe('Orçamento nº 12');
    expect(dados.text).toBe(RESUMO);
    expect(dados.files).toHaveLength(1);
    const arquivo = dados.files![0];
    expect(arquivo).toBeInstanceOf(File);
    expect(arquivo.type).toBe('application/pdf');
    expect(arquivo.name).toBe(NOME_DO_ARQUIVO);
    expect(arquivo.size).toBe(BYTES.length);
  });

  it('[C73] cancelar o compartilhamento não mostra mensagem e o botão volta', async () => {
    comCompartilhar();
    share.mockRejectedValue(new DOMException('cancelou', 'AbortError'));
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    await assentar();
    expect(screen.queryByText(ERRO_AO_COMPARTILHAR)).not.toBeInTheDocument();
    expect(within(area()).queryByRole('alert')).not.toBeInTheDocument();
    expect(botaoDaArea('Compartilhar PDF')).toBeEnabled();
  });

  it.each([
    ['rejeita com outro erro', () => share.mockRejectedValue(new DOMException('negado', 'NotAllowedError'))],
    [
      'lança na hora',
      () =>
        share.mockImplementation(() => {
          throw new TypeError('sem suporte');
        }),
    ],
  ])('[C74] quando o share %s, aparece a mensagem e "Baixar PDF" segue habilitado', async (_caso, preparar) => {
    comCompartilhar();
    preparar();
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    await assentar();
    expect(screen.getByText(ERRO_AO_COMPARTILHAR)).toBeInTheDocument();
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
  });

  it('[C84] dois toques seguidos chamam navigator.share uma vez só, e o botão fica desabilitado enquanto ele está aberto', async () => {
    comCompartilhar();
    const aberto = adiada<void>();
    share.mockReturnValue(aberto.promessa);
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    tocar('Compartilhar PDF');
    expect(share).toHaveBeenCalledTimes(1);
    expect(botaoDaArea('Compartilhar PDF')).toBeDisabled();
    await act(async () => aberto.resolver());
    expect(botaoDaArea('Compartilhar PDF')).toBeEnabled();
  });
});

describe('orcamento: baixar o PDF (S2 AC 8)', () => {
  it('[C75] "Baixar PDF" baixa com baixarArquivo o mesmo PDF e o mesmo nome do compartilhar', async () => {
    comCompartilhar();
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    tocar('Baixar PDF');
    await assentar();
    expect(baixarArquivo).toHaveBeenCalledTimes(1);
    const [arquivo, nome] = arquivoBaixado()!;
    expect(nome).toBe(NOME_DO_ARQUIVO);
    expect(arquivo).toBe(share.mock.calls[0][0].files![0]);
  });

  it('[C75] com o PDF ainda sendo desenhado, "Baixar PDF" não baixa nada', async () => {
    vi.mocked(desenharPdf).mockReturnValue(adiada<Uint8Array>().promessa);
    comOrcamentoPronto();
    abrir();
    await andar(600);
    const botao = within(area()).getByRole('button', { name: PREPARANDO });
    expect(botao).toBeDisabled();
    fireEvent.click(botao);
    await assentar();
    expect(baixarArquivo).not.toHaveBeenCalled();
  });

  it('[C76] quando o desenho falha: a mensagem, "Baixar PDF" habilitado e "Compartilhar PDF" desabilitado', async () => {
    comCompartilhar();
    vi.mocked(desenharPdf).mockRejectedValue(new Error('quebrou'));
    await abrirComPdfPronto();
    expect(screen.getByText(ERRO_AO_GERAR)).toBeInTheDocument();
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
    expect(botaoDaArea('Compartilhar PDF')).toBeDisabled();
  });

  it('[C76] o toque seguinte em "Baixar PDF" desenha de novo e, saindo o PDF, baixa e some a mensagem', async () => {
    vi.mocked(desenharPdf).mockRejectedValueOnce(new Error('quebrou'));
    await abrirComPdfPronto();
    expect(screen.getByText(ERRO_AO_GERAR)).toBeInTheDocument();
    tocar('Baixar PDF');
    await assentar();
    expect(desenhos()).toBe(2);
    expect(baixarArquivo).toHaveBeenCalledTimes(1);
    expect(arquivoBaixado()![1]).toBe(NOME_DO_ARQUIVO);
    expect(arquivoBaixado()![0].size).toBe(BYTES.length);
    expect(screen.queryByText(ERRO_AO_GERAR)).not.toBeInTheDocument();
  });

  it('[C76] saindo falha outra vez, a mensagem fica e nada é baixado', async () => {
    vi.mocked(desenharPdf).mockRejectedValue(new Error('quebrou'));
    await abrirComPdfPronto();
    tocar('Baixar PDF');
    await assentar();
    expect(desenhos()).toBe(2);
    expect(baixarArquivo).not.toHaveBeenCalled();
    expect(screen.getByText(ERRO_AO_GERAR)).toBeInTheDocument();
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
  });
});

describe('orcamento: o resumo no WhatsApp (S2 AC 9)', () => {
  it('[C77] com o WhatsApp do cliente, abre wa.me/55{número} com a mensagem, numa aba nova', async () => {
    const abrirJanela = vi.spyOn(window, 'open').mockReturnValue(null);
    await abrirComPdfPronto();
    tocar('Mandar resumo no WhatsApp');
    expect(abrirJanela).toHaveBeenCalledTimes(1);
    const [url, alvo, recursos] = abrirJanela.mock.calls[0];
    expect(url).toBe(`https://wa.me/5511912345678?text=${encodeURIComponent(RESUMO)}`);
    expect(alvo).toBe('_blank');
    expect(String(recursos)).toContain('noopener');
  });

  it('[C77] sem o WhatsApp do cliente, abre https://wa.me/?text= com a mensagem', async () => {
    const abrirJanela = vi.spyOn(window, 'open').mockReturnValue(null);
    await abrirComPdfPronto({ cliente: { ...ORCAMENTO_DA_MARIA.cliente, telefone: '' } });
    tocar('Mandar resumo no WhatsApp');
    expect(abrirJanela.mock.calls[0][0]).toBe(`https://wa.me/?text=${encodeURIComponent(RESUMO)}`);
  });
});

describe('orcamento: a medição do que saiu (S2 AC 10)', () => {
  const baixou = (sendBeacon: ReturnType<typeof ligarMedicao>) =>
    enviados(sendBeacon).filter((e) => e.f === 'orcamento' && e.e === 'baixou');

  it('[C80] marca baixou quando "Compartilhar PDF" compartilha', async () => {
    const sendBeacon = ligarMedicao();
    comCompartilhar();
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    expect(baixou(sendBeacon)).toHaveLength(0);
    await assentar();
    expect(baixou(sendBeacon)).toHaveLength(1);
  });

  it('[C80] marca baixou quando "Baixar PDF" baixa', async () => {
    const sendBeacon = ligarMedicao();
    await abrirComPdfPronto();
    tocar('Baixar PDF');
    await assentar();
    expect(baixou(sendBeacon)).toHaveLength(1);
  });

  it('[C80] marca baixou quando "Mandar resumo no WhatsApp" abre o WhatsApp', async () => {
    const sendBeacon = ligarMedicao();
    vi.spyOn(window, 'open').mockReturnValue(null);
    await abrirComPdfPronto();
    tocar('Mandar resumo no WhatsApp');
    expect(baixou(sendBeacon)).toHaveLength(1);
  });

  it.each([
    ['o compartilhamento é cancelado', () => share.mockRejectedValue(new DOMException('cancelou', 'AbortError'))],
    ['o compartilhamento falha', () => share.mockRejectedValue(new DOMException('negado', 'NotAllowedError'))],
  ])('[C80] não marca quando %s', async (_caso, preparar) => {
    const sendBeacon = ligarMedicao();
    comCompartilhar();
    preparar();
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    await assentar();
    expect(baixou(sendBeacon)).toHaveLength(0);
  });

  it('[C80] não marca quando o PDF não sai, nem no desenho nem no toque em "Baixar PDF"', async () => {
    const sendBeacon = ligarMedicao();
    vi.mocked(desenharPdf).mockRejectedValue(new Error('quebrou'));
    await abrirComPdfPronto();
    tocar('Baixar PDF');
    await assentar();
    expect(baixou(sendBeacon)).toHaveLength(0);
  });
});

describe('orcamento: desenhos que se cruzam (S2 AC 3)', () => {
  it('[C83] o desenho antigo que termina depois do novo é descartado: "Baixar PDF" baixa o do último estado', async () => {
    const antigo = adiada<Uint8Array>();
    const novo = adiada<Uint8Array>();
    vi.mocked(desenharPdf).mockReturnValueOnce(antigo.promessa).mockReturnValueOnce(novo.promessa);
    comOrcamentoPronto();
    abrir();
    await andar(600);
    digitar('Desconto (opcional)', '20');
    await andar(600);
    expect(desenhos()).toBe(2);
    expect(JSON.stringify(vi.mocked(desenharPdf).mock.calls[1][0])).toContain('R$ 311,92');

    await act(async () => novo.resolver(new Uint8Array([1, 2, 3])));
    await act(async () => antigo.resolver(new Uint8Array([9])));
    tocar('Baixar PDF');
    await assentar();
    expect(arquivoBaixado()![0].size).toBe(3);
  });

  it('[C83] o desenho antigo que termina antes do novo não vale para o estado novo', async () => {
    const antigo = adiada<Uint8Array>();
    const novo = adiada<Uint8Array>();
    vi.mocked(desenharPdf).mockReturnValueOnce(antigo.promessa).mockReturnValueOnce(novo.promessa);
    comOrcamentoPronto();
    abrir();
    await andar(600);
    digitar('Desconto (opcional)', '20');
    await act(async () => antigo.resolver(new Uint8Array([9])));
    expect(within(area()).getByRole('button', { name: PREPARANDO })).toBeDisabled();
    await andar(600);
    await act(async () => novo.resolver(new Uint8Array([1, 2, 3])));
    tocar('Baixar PDF');
    await assentar();
    expect(arquivoBaixado()![0].size).toBe(3);
  });

  it('[C83] desmontar a página durante um desenho não atualiza estado nenhum', async () => {
    const erros = vi.spyOn(console, 'error');
    const desenho = adiada<Uint8Array>();
    vi.mocked(desenharPdf).mockReturnValue(desenho.promessa);
    comOrcamentoPronto();
    const { unmount } = abrir();
    await andar(600);
    unmount();
    await act(async () => desenho.resolver(BYTES));
    expect(erros).not.toHaveBeenCalled();
  });
});
