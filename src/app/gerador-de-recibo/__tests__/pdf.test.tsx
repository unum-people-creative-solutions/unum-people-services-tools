import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentoParaPdf } from '@/utils/documentos/documento';
import { desenharPdf } from '@/utils/documentos/pdf';
import { baixarArquivo } from '@/utils/qr/arquivo';
import { campo, CHAVE_NEGOCIO, digitar, digitarESair, guardar, NEGOCIO_DA_ANA } from '@/test/orcamento';
import { desligarMedicao, enviados, ligarMedicao } from '@/test/medicao';
import { canvasQueAnota, quadroDaAssinatura, traco } from '@/test/quadro';
import { abrir, CHAVE_RECIBO, RECIBO_DO_EXEMPLO } from '@/test/recibo';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

// O desenho e o download são trocados por espiões: aqui se prova a tela, o tempo e os toques. O PDF de
// verdade é provado em `utils/recibo/__tests__/pdf-real.test.ts` e em `pdf-de-verdade.test.tsx`.
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn() }));
vi.mock('@/utils/qr/arquivo', async (original) => ({
  ...(await original<typeof import('@/utils/qr/arquivo')>()),
  baixarArquivo: vi.fn(),
}));

const BYTES = new Uint8Array([37, 80, 68, 70, 45]);
const RESUMO = 'Olá, Maria! Segue o recibo nº 7 de Ateliê da Ana.\nValor recebido: R$ 350,91 em 19/12/2026.\nObrigado pela preferência!';
const NOME_DO_ARQUIVO = 'recibo-7-maria-jose-souza.pdf';
const ERRO_AO_COMPARTILHAR = 'Não deu para compartilhar. Use Baixar PDF.';
const ERRO_AO_GERAR = 'Não deu para gerar o PDF. Tente de novo.';
const PREPARANDO = 'Preparando o PDF…';
const FALTA = 'Para gerar o PDF, falta:';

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

const andar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
/** Deixa as promessas resolvidas chegarem à tela. */
const assentar = () => andar(0);

const comReciboPronto = (parte: Record<string, unknown> = {}, negocio: Record<string, unknown> = {}) => {
  guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, ...negocio });
  guardar(CHAVE_RECIBO, { ...RECIBO_DO_EXEMPLO, ...parte });
};
const area = () => screen.getByRole('region', { name: 'Seu recibo' });
const botaoDaArea = (nome: string) => within(area()).getByRole('button', { name: nome }) as HTMLButtonElement;
const tocar = (nome: string) => fireEvent.click(botaoDaArea(nome));
const desenhos = () => vi.mocked(desenharPdf).mock.calls.length;
const desenhado = (n = -1) => vi.mocked(desenharPdf).mock.calls.at(n)![0] as DocumentoParaPdf;
const arquivoBaixado = () => vi.mocked(baixarArquivo).mock.calls.at(-1) as [File, string] | undefined;
const tresBotoesDesabilitados = () => {
  for (const nome of [/^(Compartilhar PDF|Preparando o PDF…)$/, /^(Baixar PDF|Preparando o PDF…)$/, 'Mandar resumo no WhatsApp']) {
    within(area())
      .getAllByRole('button', { name: nome })
      .forEach((b) => expect(b).toBeDisabled());
  }
};
const assinar = () => traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);

/** Abre a página pronta e espera o PDF sair. */
async function abrirComPdfPronto(parte: Record<string, unknown> = {}) {
  comReciboPronto(parte);
  abrir();
  await andar(600);
}

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(2026, 11, 19, 10, 0, 0));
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

describe('recibo: quando o recibo está pronto, na página (S2 AC 1)', () => {
  it('[C48] o recibo do exemplo guardado está pronto: sem a lista do que falta e com o PDF desenhado', async () => {
    await abrirComPdfPronto();
    expect(area()).not.toHaveTextContent(FALTA);
    expect(desenhos()).toBe(1);
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
  });

  it.each([
    ['o valor vazio', '', 'o valor recebido'],
    ['R$ 0,00', '0,00', 'o valor recebido'],
    ['R$ 10.000.000,00', '10.000.000,00', 'corrigir os campos marcados'],
  ])('[C48] com %s digitado, o recibo não fica pronto', async (_caso, valor, falta) => {
    comReciboPronto();
    abrir();
    digitarESair('Valor recebido', valor);
    expect(area()).toHaveTextContent(`${FALTA} ${falta}`);
    await andar(5000);
    expect(desenhos()).toBe(0);
  });

  it.each([
    ['R$ 0,01', '0,01'],
    ['R$ 9.999.999,99', '9.999.999,99'],
  ])('[C48] com %s digitado, o recibo fica pronto', async (_caso, valor) => {
    comReciboPronto();
    abrir();
    digitarESair('Valor recebido', valor);
    expect(area()).not.toHaveTextContent(FALTA);
    await andar(600);
    expect(desenhos()).toBe(1);
  });
});

describe('recibo: o número e a data tiram o pronto (S2 AC 1)', () => {
  it.each([
    ['vazio', ''],
    ['0', '0'],
  ])('[C49] "Recibo nº" %s mostra o erro ao sair, marca o campo e deixa o recibo sem PDF', async (_caso, numero) => {
    comCompartilhar();
    comReciboPronto();
    abrir();
    digitarESair('Recibo nº', numero);
    expect(screen.getByText('Use um número de 1 a 999999.')).toBeInTheDocument();
    expect(campo('Recibo nº')).toHaveAttribute('aria-invalid', 'true');
    expect(area()).toHaveTextContent(`${FALTA} corrigir os campos marcados`);
    expect(within(area()).queryByRole('group', { name: /Prévia/ })).not.toBeInTheDocument();
    tresBotoesDesabilitados();
    await andar(600);
    expect(desenhos()).toBe(0);
  });

  it('[C49] "Data do pagamento" vazia mostra "Escolha a data." ao sair, marca o campo e deixa o recibo sem PDF', async () => {
    comCompartilhar();
    comReciboPronto();
    abrir();
    digitarESair('Data do pagamento', '');
    expect(screen.getByText('Escolha a data.')).toBeInTheDocument();
    expect(campo('Data do pagamento')).toHaveAttribute('aria-invalid', 'true');
    expect(area()).toHaveTextContent(`${FALTA} corrigir os campos marcados`);
    tresBotoesDesabilitados();
    await andar(600);
    expect(desenhos()).toBe(0);
  });

  it.each(['1', '999999'])('[C49] o número %s deixa o recibo pronto, e o PDF sai com ele', async (numero) => {
    comReciboPronto();
    abrir();
    digitarESair('Recibo nº', numero);
    expect(area()).not.toHaveTextContent(FALTA);
    await andar(600);
    expect(desenhos()).toBe(1);
    expect(desenhado().numero).toBe(Number(numero));
  });
});

describe('recibo: o que falta para o PDF (S2 AC 2)', () => {
  it('[C50] a primeira visita mostra os quatro que faltam, separados por vírgulas, e os três botões desabilitados', () => {
    comCompartilhar();
    abrir();
    expect(area()).toHaveTextContent(
      `${FALTA} o nome do seu negócio, o nome de quem pagou, o valor recebido, a que se refere o pagamento`,
    );
    expect(area()).not.toHaveTextContent('corrigir os campos marcados');
    tresBotoesDesabilitados();
  });

  it.each<[string, Record<string, unknown>, Record<string, unknown>, string]>([
    ['o nome do seu negócio', {}, { nome: '' }, 'o nome do seu negócio'],
    ['o nome de quem pagou', { pagador: { ...RECIBO_DO_EXEMPLO.pagador, nome: '' } }, {}, 'o nome de quem pagou'],
    ['o valor recebido', { valorCentavos: 0 }, {}, 'o valor recebido'],
    ['a que se refere o pagamento', { referente: '' }, {}, 'a que se refere o pagamento'],
    ['corrigir os campos marcados', {}, { email: 'ana@' }, 'corrigir os campos marcados'],
    ['dois juntos', { valorCentavos: 0, referente: '' }, {}, 'o valor recebido, a que se refere o pagamento'],
    [
      'os cinco juntos',
      { pagador: { ...RECIBO_DO_EXEMPLO.pagador, nome: '' }, valorCentavos: 0, referente: '' },
      { nome: 'A', email: 'ana@' },
      'o nome do seu negócio, o nome de quem pagou, o valor recebido, a que se refere o pagamento, corrigir os campos marcados',
    ],
  ])('[C50] falta %s', (_caso, recibo, negocio, lista) => {
    comCompartilhar();
    comReciboPronto(recibo, negocio);
    abrir();
    const texto = area().textContent ?? '';
    expect(texto).toContain(`${FALTA} ${lista}`);
    // A lista termina ali: nada do que não falta vem depois dela.
    expect(texto.slice(texto.indexOf(FALTA)).split(/(?=Compartilhar|Baixar|Mandar|Preparando)/)[0].trim()).toBe(`${FALTA} ${lista}`);
    tresBotoesDesabilitados();
  });

  it('[C50] o valor acima do limite entra como "corrigir os campos marcados", não como "o valor recebido"', () => {
    comReciboPronto();
    abrir();
    digitarESair('Valor recebido', '10.000.000,00');
    expect(area()).toHaveTextContent(`${FALTA} corrigir os campos marcados`);
    expect(area()).not.toHaveTextContent('o valor recebido');
  });

  it('[C50] o que falta acompanha o preenchimento e some quando o recibo fica pronto', async () => {
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    expect(area()).toHaveTextContent(`${FALTA} o nome de quem pagou, o valor recebido, a que se refere o pagamento`);
    digitar('Nome de quem pagou', 'Maria');
    digitar('Valor recebido', '150');
    expect(area()).toHaveTextContent(`${FALTA} a que se refere o pagamento`);
    digitar('Referente a', 'Conserto da geladeira');
    expect(area()).not.toHaveTextContent(FALTA);
    await andar(600);
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
    expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeEnabled();
  });
});

describe('recibo: quando o PDF é desenhado (S2 AC 3)', () => {
  it('[C51] aos 599 ms nada foi desenhado e aos 600 ms uma vez', async () => {
    comReciboPronto();
    abrir();
    await andar(599);
    expect(desenhos()).toBe(0);
    await andar(1);
    expect(desenhos()).toBe(1);
    await andar(5000);
    expect(desenhos()).toBe(1);
  });

  it('[C51] uma mudança aos 300 ms recomeça a contagem: um desenho só, aos 900 ms', async () => {
    comReciboPronto();
    abrir();
    await andar(300);
    digitar('Nome de quem pagou', 'Maria Souza');
    await andar(599);
    expect(desenhos()).toBe(0);
    await andar(1);
    expect(desenhos()).toBe(1);
    expect(JSON.stringify(desenhado())).toContain('Maria Souza');
    await andar(5000);
    expect(desenhos()).toBe(1);
  });

  it('[C51] assinar aos 300 ms recomeça a contagem, e o PDF sai com a assinatura', async () => {
    canvasQueAnota();
    comReciboPronto();
    abrir();
    await andar(300);
    assinar();
    await andar(599);
    expect(desenhos()).toBe(0);
    await andar(1);
    expect(desenhos()).toBe(1);
    expect(desenhado().assinatura?.imagem?.dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('[C51] com o PDF pronto, assinar e "Limpar" são mudanças: cada um desenha de novo 600 ms depois', async () => {
    canvasQueAnota();
    await abrirComPdfPronto();
    expect(desenhos()).toBe(1);
    assinar();
    await andar(599);
    expect(desenhos()).toBe(1);
    await andar(1);
    expect(desenhos()).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    await andar(599);
    expect(desenhos()).toBe(2);
    await andar(1);
    expect(desenhos()).toBe(3);
  });

  it('[C51] uma mudança com o PDF pronto desenha de novo 600 ms depois, com o recibo novo', async () => {
    await abrirComPdfPronto();
    digitar('Valor recebido', '400');
    await andar(599);
    expect(desenhos()).toBe(1);
    await andar(1);
    expect(desenhos()).toBe(2);
    expect(desenhado().destaque?.valor).toBe('R$ 400,00');
  });

  it('[C52] sem estar pronto nada é desenhado', async () => {
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome de quem pagou', 'Maria');
    await andar(5000);
    expect(desenhos()).toBe(0);
  });

  it('[C52] apagar o nome de quem pagou aos 300 ms cancela o desenho pendente', async () => {
    comReciboPronto();
    abrir();
    await andar(300);
    digitar('Nome de quem pagou', '');
    await andar(5000);
    expect(desenhos()).toBe(0);
  });

  it('[C53] enquanto o PDF é desenhado, "Compartilhar PDF" e "Baixar PDF" mostram "Preparando o PDF…" desabilitados', async () => {
    comCompartilhar();
    const desenho = adiada<Uint8Array>();
    vi.mocked(desenharPdf).mockReturnValue(desenho.promessa);
    comReciboPronto();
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

  it('[C53] sem compartilhar, só "Baixar PDF" mostra "Preparando o PDF…"', async () => {
    comReciboPronto();
    abrir();
    expect(within(area()).getAllByRole('button', { name: PREPARANDO })).toHaveLength(1);
    await andar(600);
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
  });
});

describe('recibo: a assinatura que vai para o PDF (S1 AC 8)', () => {
  it('[C29] depois de assinar e tocar em "Limpar", o recibo é desenhado de novo sem a assinatura', async () => {
    canvasQueAnota();
    await abrirComPdfPronto();
    assinar();
    await andar(600);
    expect(desenhado().assinatura?.imagem).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    await andar(600);
    expect(desenhos()).toBe(3);
    expect(desenhado().assinatura?.imagem).toBeNull();
    // O quadro volta a aceitar um traço novo, que volta ao PDF.
    assinar();
    await andar(600);
    expect(desenhado().assinatura?.imagem?.dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('[C30] o quadro nunca tocado vale como sem assinatura: o PDF sai com a assinatura nula', async () => {
    await abrirComPdfPronto();
    expect(desenhado().assinatura).toMatchObject({ imagem: null });
  });

  it('[C30] um toque sem mover o ponteiro não é traço: nada muda e a assinatura segue nula', async () => {
    canvasQueAnota();
    await abrirComPdfPronto();
    traco(quadroDaAssinatura(), [[10, 10]]);
    await andar(600);
    expect(desenhos()).toBe(1);
    expect(desenhado().assinatura?.imagem).toBeNull();
  });

  it('[C30] o quadro depois de "Limpar" vale como sem assinatura', async () => {
    canvasQueAnota();
    comReciboPronto();
    abrir();
    assinar();
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    await andar(600);
    expect(desenhos()).toBe(1);
    expect(desenhado().assinatura?.imagem).toBeNull();
  });

  it('[C39] com o localStorage bloqueado a página fica pronta e gera o PDF com a assinatura, sem mensagem de erro', async () => {
    canvasQueAnota();
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('bloqueado', 'SecurityError');
    });
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('bloqueado', 'SecurityError');
    });
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome de quem pagou', 'Maria José Souza');
    digitar('Valor recebido', '350,91');
    digitar('Referente a', 'Cortina');
    assinar();
    await andar(600);
    expect(desenhos()).toBe(1);
    expect(desenhado().assinatura?.imagem).not.toBeNull();
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('[C39] com o localStorage cheio a página fica pronta e gera o PDF, sem mensagem de erro', async () => {
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome de quem pagou', 'Maria José Souza');
    digitar('Valor recebido', '350,91');
    digitar('Referente a', 'Cortina');
    await andar(600);
    expect(desenhos()).toBe(1);
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('recibo: o botão de compartilhar (S2 AC 8)', () => {
  it('[C73] com canShare verdadeiro, "Compartilhar PDF" aparece como botão principal, antes dos outros dois', async () => {
    comCompartilhar(true);
    await abrirComPdfPronto();
    const nomes = within(area()).getAllByRole('button').map((b) => b.textContent);
    expect(nomes.slice(0, 3)).toEqual(['Compartilhar PDF', 'Baixar PDF', 'Mandar resumo no WhatsApp']);
    expect(botaoDaArea('Compartilhar PDF').className).not.toBe(botaoDaArea('Baixar PDF').className);
    expect(canShare.mock.calls[0]?.[0]?.files?.[0]?.type).toBe('application/pdf');
  });

  it.each([
    ['canShare falso', false],
    ['sem canShare', 'sem'],
    ['canShare que lança', 'lanca'],
  ] as const)('[C73] com %s não há "Compartilhar PDF", e "Baixar PDF" e "Mandar resumo no WhatsApp" aparecem', async (_caso, pode) => {
    comCompartilhar(pode);
    await abrirComPdfPronto();
    expect(within(area()).queryByRole('button', { name: 'Compartilhar PDF' })).not.toBeInTheDocument();
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
    expect(botaoDaArea('Mandar resumo no WhatsApp')).toBeEnabled();
  });

  it('[C74] [C79] o toque chama navigator.share na hora com o PDF, o título "Recibo nº 7" e o resumo', async () => {
    comCompartilhar();
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    // O `fireEvent.click` já voltou: nada de espera entre o toque e o `share`.
    expect(share).toHaveBeenCalledTimes(1);
    const dados = share.mock.calls[0][0];
    expect(dados.title).toBe('Recibo nº 7');
    expect(dados.text).toBe(RESUMO);
    expect(dados.files).toHaveLength(1);
    const arquivo = dados.files![0];
    expect(arquivo).toBeInstanceOf(File);
    expect(arquivo.type).toBe('application/pdf');
    expect(arquivo.name).toBe(NOME_DO_ARQUIVO);
    expect(arquivo.size).toBe(BYTES.length);
  });

  it('[C75] cancelar o compartilhamento não mostra mensagem e o botão volta', async () => {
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
  ])('[C75] quando o share %s, aparece a mensagem e "Baixar PDF" segue habilitado', async (_caso, preparar) => {
    comCompartilhar();
    preparar();
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    await assentar();
    expect(screen.getByText(ERRO_AO_COMPARTILHAR)).toBeInTheDocument();
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
  });

  it('[C85] dois toques seguidos chamam navigator.share uma vez só, e o botão fica desabilitado enquanto ele está aberto', async () => {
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

describe('recibo: baixar o PDF (S2 AC 8)', () => {
  it('[C76] "Baixar PDF" baixa com baixarArquivo o mesmo PDF e o mesmo nome do compartilhar', async () => {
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

  it('[C76] com o PDF ainda sendo desenhado, "Baixar PDF" não baixa nada', async () => {
    vi.mocked(desenharPdf).mockReturnValue(adiada<Uint8Array>().promessa);
    comReciboPronto();
    abrir();
    await andar(600);
    const botao = within(area()).getByRole('button', { name: PREPARANDO });
    expect(botao).toBeDisabled();
    fireEvent.click(botao);
    await assentar();
    expect(baixarArquivo).not.toHaveBeenCalled();
  });

  it('[C77] quando o desenho falha: a mensagem, "Baixar PDF" habilitado e "Compartilhar PDF" desabilitado', async () => {
    comCompartilhar();
    vi.mocked(desenharPdf).mockRejectedValue(new Error('quebrou'));
    await abrirComPdfPronto();
    expect(screen.getByText(ERRO_AO_GERAR)).toBeInTheDocument();
    expect(botaoDaArea('Baixar PDF')).toBeEnabled();
    expect(botaoDaArea('Compartilhar PDF')).toBeDisabled();
  });

  it('[C77] o toque seguinte em "Baixar PDF" desenha de novo e, saindo o PDF, baixa e some a mensagem', async () => {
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

  it('[C77] saindo falha outra vez, a mensagem fica e nada é baixado', async () => {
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

describe('recibo: o resumo no WhatsApp (S2 AC 9)', () => {
  it('[C78] [C79] com o WhatsApp de quem pagou, abre wa.me/55{número} com a mensagem, numa aba nova', async () => {
    const abrirJanela = vi.spyOn(window, 'open').mockReturnValue(null);
    await abrirComPdfPronto();
    tocar('Mandar resumo no WhatsApp');
    expect(abrirJanela).toHaveBeenCalledTimes(1);
    const [url, alvo, recursos] = abrirJanela.mock.calls[0];
    expect(url).toBe(`https://wa.me/5511912345678?text=${encodeURIComponent(RESUMO)}`);
    expect(alvo).toBe('_blank');
    expect(String(recursos)).toContain('noopener');
  });

  it('[C78] sem o WhatsApp de quem pagou, abre https://wa.me/?text= com a mensagem', async () => {
    const abrirJanela = vi.spyOn(window, 'open').mockReturnValue(null);
    await abrirComPdfPronto({ pagador: { ...RECIBO_DO_EXEMPLO.pagador, telefone: '' } });
    tocar('Mandar resumo no WhatsApp');
    expect(abrirJanela.mock.calls[0][0]).toBe(`https://wa.me/?text=${encodeURIComponent(RESUMO)}`);
  });
});

describe('recibo: a medição do que saiu (S2 AC 10)', () => {
  const baixou = (sendBeacon: ReturnType<typeof ligarMedicao>) => enviados(sendBeacon).filter((e) => e.e === 'baixou');

  it('[C81] marca baixou do recibo quando "Compartilhar PDF" compartilha', async () => {
    const sendBeacon = ligarMedicao();
    comCompartilhar();
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    expect(baixou(sendBeacon)).toHaveLength(0);
    await assentar();
    expect(baixou(sendBeacon)).toEqual([{ f: 'recibo', e: 'baixou' }]);
  });

  it('[C81] marca baixou do recibo quando "Baixar PDF" baixa', async () => {
    const sendBeacon = ligarMedicao();
    await abrirComPdfPronto();
    tocar('Baixar PDF');
    await assentar();
    expect(baixou(sendBeacon)).toEqual([{ f: 'recibo', e: 'baixou' }]);
  });

  it('[C81] marca baixou do recibo quando "Mandar resumo no WhatsApp" abre o WhatsApp', async () => {
    const sendBeacon = ligarMedicao();
    vi.spyOn(window, 'open').mockReturnValue(null);
    await abrirComPdfPronto();
    tocar('Mandar resumo no WhatsApp');
    expect(baixou(sendBeacon)).toEqual([{ f: 'recibo', e: 'baixou' }]);
  });

  it.each([
    ['o compartilhamento é cancelado', () => share.mockRejectedValue(new DOMException('cancelou', 'AbortError'))],
    ['o compartilhamento falha', () => share.mockRejectedValue(new DOMException('negado', 'NotAllowedError'))],
  ])('[C81] não marca quando %s', async (_caso, preparar) => {
    const sendBeacon = ligarMedicao();
    comCompartilhar();
    preparar();
    await abrirComPdfPronto();
    tocar('Compartilhar PDF');
    await assentar();
    expect(baixou(sendBeacon)).toHaveLength(0);
  });

  it('[C81] não marca quando o PDF não sai, nem no desenho nem no toque em "Baixar PDF"', async () => {
    const sendBeacon = ligarMedicao();
    vi.mocked(desenharPdf).mockRejectedValue(new Error('quebrou'));
    await abrirComPdfPronto();
    tocar('Baixar PDF');
    await assentar();
    expect(baixou(sendBeacon)).toHaveLength(0);
  });
});

describe('recibo: desenhos que se cruzam (S2 AC 3)', () => {
  it('[C84] o desenho antigo que termina depois do novo é descartado: "Baixar PDF" baixa o do último estado', async () => {
    const antigo = adiada<Uint8Array>();
    const novo = adiada<Uint8Array>();
    vi.mocked(desenharPdf).mockReturnValueOnce(antigo.promessa).mockReturnValueOnce(novo.promessa);
    comReciboPronto();
    abrir();
    await andar(600);
    digitar('Valor recebido', '400');
    await andar(600);
    expect(desenhos()).toBe(2);
    expect(desenhado().destaque?.valor).toBe('R$ 400,00');

    await act(async () => novo.resolver(new Uint8Array([1, 2, 3])));
    await act(async () => antigo.resolver(new Uint8Array([9])));
    tocar('Baixar PDF');
    await assentar();
    expect(arquivoBaixado()![0].size).toBe(3);
  });

  it('[C84] um traço novo durante o desenho descarta o desenho antigo, mesmo que ele termine depois', async () => {
    canvasQueAnota();
    const antigo = adiada<Uint8Array>();
    const novo = adiada<Uint8Array>();
    vi.mocked(desenharPdf).mockReturnValueOnce(antigo.promessa).mockReturnValueOnce(novo.promessa);
    comReciboPronto();
    abrir();
    await andar(600);
    assinar();
    await act(async () => antigo.resolver(new Uint8Array([9])));
    expect(within(area()).getByRole('button', { name: PREPARANDO })).toBeDisabled();
    await andar(600);
    expect(desenhado().assinatura?.imagem).not.toBeNull();
    await act(async () => novo.resolver(new Uint8Array([1, 2, 3])));
    tocar('Baixar PDF');
    await assentar();
    expect(arquivoBaixado()![0].size).toBe(3);
  });

  it('[C84] desmontar a página durante um desenho não atualiza estado nenhum', async () => {
    const erros = vi.spyOn(console, 'error');
    const desenho = adiada<Uint8Array>();
    vi.mocked(desenharPdf).mockReturnValue(desenho.promessa);
    comReciboPronto();
    const { unmount } = abrir();
    await andar(600);
    unmount();
    await act(async () => desenho.resolver(BYTES));
    expect(erros).not.toHaveBeenCalled();
  });
});
