import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AssinaturaView from '../AssinaturaView';
import { desligarMedicao, enviados, ligarMedicao } from '@/test/medicao';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const COPIADA = 'Assinatura copiada. Agora cole no seu e-mail.';
const NAO_COPIOU =
  'Não conseguimos copiar. Selecione a assinatura na prévia e copie com Ctrl+C. No celular, toque e segure.';

const digitar = (rotulo: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const botao = (nome: string) => screen.getByRole('button', { name: nome });
const previa = () => screen.getByTestId('assinatura');
const status = () => screen.getByRole('status');

const ANA: [string, string][] = [
  ['Nome', 'Ana Souza'],
  ['Cargo ou profissão (opcional)', 'Confeiteira'],
  ['Empresa ou negócio (opcional)', 'Doces da Ana'],
  ['Frase (opcional)', 'Encomendas com 2 dias de antecedência.'],
  ['WhatsApp (opcional)', '(11) 98765-4321'],
  ['E-mail (opcional)', 'contato@docesdaana.com.br'],
  ['Site ou página (opcional)', 'unumbio.app/docesdaana'],
  ['Endereço (opcional)', 'Rua das Flores, 120 - Centro, Campinas - SP'],
  ['Instagram', '@docesdaana'],
];
const TEXTO_DA_ANA = [
  'Ana Souza',
  'Confeiteira · Doces da Ana',
  'WhatsApp (11) 98765-4321',
  'E-mail contato@docesdaana.com.br',
  'Site unumbio.app/docesdaana',
  'Rua das Flores, 120 - Centro, Campinas - SP',
  'Instagram https://instagram.com/docesdaana',
  'Encomendas com 2 dias de antecedência.',
].join('\n');

const preencherAna = () => ANA.forEach(([rotulo, valor]) => digitar(rotulo, valor));
const clicar = (nome: string) =>
  act(async () => {
    fireEvent.click(botao(nome));
  });
const eventos = (sendBeacon: ReturnType<typeof ligarMedicao>) => enviados(sendBeacon).map((x) => x.e);
const baixou = (sendBeacon: ReturnType<typeof ligarMedicao>) => eventos(sendBeacon).filter((e) => e === 'baixou');

function lerBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsText(blob);
  });
}

/** O que `navigator.clipboard.write` recebeu: o tipo de cada parte e o texto dela. */
async function partesCopiadas(write: ReturnType<typeof vi.fn>, chamada = 0) {
  const [itens] = write.mock.calls[chamada] as [FakeClipboardItem[]];
  expect(itens).toHaveLength(1);
  const partes: Record<string, string> = {};
  for (const [tipo, blob] of Object.entries(itens[0].dados)) partes[tipo] = await lerBlob(blob);
  return partes;
}

class FakeClipboardItem {
  constructor(public dados: Record<string, Blob>) {}
}

let write: ReturnType<typeof vi.fn>;
let writeText: ReturnType<typeof vi.fn>;
let execCommand: ReturnType<typeof vi.fn>;
let selecionadoNaCopia: string[];
let sendBeacon: ReturnType<typeof ligarMedicao>;

/** Um navegador que tem `ClipboardItem` e `clipboard.write`. */
function navegadorCompleto() {
  vi.stubGlobal('ClipboardItem', FakeClipboardItem);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write, writeText } });
}

beforeEach(() => {
  window.localStorage.clear();
  sendBeacon = ligarMedicao();
  write = vi.fn(() => Promise.resolve());
  writeText = vi.fn(() => Promise.resolve());
  selecionadoNaCopia = [];
  execCommand = vi.fn(() => {
    selecionadoNaCopia.push(window.getSelection()?.toString() ?? '');
    return true;
  });
  Object.defineProperty(document, 'execCommand', { configurable: true, writable: true, value: execCommand });
  navegadorCompleto();
});

afterEach(() => {
  desligarMedicao();
  Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(document, 'execCommand');
  window.getSelection()?.removeAllRanges();
});

describe('"Copiar assinatura" (S2 AC 1)', () => {
  it('[C58] copia o HTML da prévia como text/html e o texto puro como text/plain, e avisa', async () => {
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');

    expect(write).toHaveBeenCalledTimes(1);
    const partes = await partesCopiadas(write);
    expect(Object.keys(partes).sort()).toEqual(['text/html', 'text/plain']);
    // O mesmo HTML passado pelo mesmo leitor dá o mesmo DOM da prévia, caractere a caractere.
    const lido = document.createElement('div');
    lido.innerHTML = partes['text/html'];
    expect(partes['text/html'].startsWith('<table cellpadding="0" cellspacing="0" border="0"')).toBe(true);
    expect(lido.innerHTML).toBe(previa().innerHTML);
    expect(partes['text/plain']).toBe(TEXTO_DA_ANA);

    expect(status()).toHaveTextContent(COPIADA);
    expect(execCommand).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
  });

  it('[C58] o HTML copiado acompanha o modelo e a cor escolhidos', async () => {
    render(<AssinaturaView />);
    preencherAna();
    fireEvent.click(screen.getByRole('radio', { name: 'Empilhado' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Vinho' }));
    await clicar('Copiar assinatura');
    const { 'text/html': html } = await partesCopiadas(write);
    expect(html).toContain('border-top:2px solid #7a1335');
    expect(html).not.toContain('border-left:2px solid');
  });

  it('[C58] marca baixou uma vez, com a ferramenta assinatura-email', async () => {
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');
    expect(enviados(sendBeacon).filter((x) => x.e === 'baixou')).toEqual([{ f: 'assinatura-email', e: 'baixou' }]);
  });
});

describe('Sem a cópia moderna (S2 AC 2)', () => {
  it('[C61] sem ClipboardItem seleciona a assinatura da prévia, copia com execCommand e avisa', async () => {
    vi.unstubAllGlobals();
    sendBeacon = ligarMedicao();
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write, writeText } });
    expect(typeof (globalThis as { ClipboardItem?: unknown }).ClipboardItem).toBe('undefined');

    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');

    expect(write).not.toHaveBeenCalled();
    expect(execCommand).toHaveBeenCalledTimes(1);
    expect(execCommand).toHaveBeenCalledWith('copy');
    // No instante da cópia, o que está selecionado é a assinatura da prévia.
    expect(selecionadoNaCopia[0]).toContain('Ana Souza');
    expect(selecionadoNaCopia[0]).toContain('(11) 98765-4321');
    expect(selecionadoNaCopia[0]).not.toContain('Olá, Marcos');
    expect(status()).toHaveTextContent(COPIADA);
    expect(baixou(sendBeacon)).toHaveLength(1);
  });

  it('[C61] sem navigator.clipboard nenhum também cai no execCommand', async () => {
    Reflect.deleteProperty(navigator, 'clipboard');
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(status()).toHaveTextContent(COPIADA);
  });

  it('[C62] quando clipboard.write recusa, seleciona a assinatura da prévia, copia com execCommand e avisa', async () => {
    write.mockRejectedValue(new DOMException('negado', 'NotAllowedError'));
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');

    expect(write).toHaveBeenCalledTimes(1);
    expect(execCommand).toHaveBeenCalledTimes(1);
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(selecionadoNaCopia[0]).toContain('Ana Souza');
    expect(status()).toHaveTextContent(COPIADA);
    expect(screen.queryByText(NAO_COPIOU)).not.toBeInTheDocument();
    expect(baixou(sendBeacon)).toHaveLength(1);
  });

  it.each([
    ['execCommand devolve false', () => execCommand.mockImplementation(() => false)],
    [
      'execCommand lança',
      () =>
        execCommand.mockImplementation(() => {
          throw new Error('sem permissão');
        }),
    ],
  ])('[C63] se clipboard.write recusa e %s, mostra como copiar à mão, sem o aviso de cópia e sem baixou', async (_caso, falhar) => {
    write.mockRejectedValue(new DOMException('negado', 'NotAllowedError'));
    falhar();
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');

    expect(execCommand).toHaveBeenCalledTimes(1);
    expect(screen.getByText(NAO_COPIOU)).toBeInTheDocument();
    expect(screen.queryByText(COPIADA)).not.toBeInTheDocument();
    expect(eventos(sendBeacon)).not.toContain('baixou');
  });

  it('[C63] sem ClipboardItem e com execCommand falhando, mostra como copiar à mão e não marca baixou', async () => {
    vi.unstubAllGlobals();
    sendBeacon = ligarMedicao();
    execCommand.mockImplementation(() => false);
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');
    expect(screen.getByText(NAO_COPIOU)).toBeInTheDocument();
    expect(screen.queryByText(COPIADA)).not.toBeInTheDocument();
    expect(eventos(sendBeacon)).not.toContain('baixou');
  });

  it('[C63] o aviso de falha é anunciado como alerta e some quando o visitante muda um campo', async () => {
    write.mockRejectedValue(new Error('negado'));
    execCommand.mockImplementation(() => false);
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');
    expect(screen.getByRole('alert')).toHaveTextContent(NAO_COPIOU);
    digitar('Cargo ou profissão (opcional)', 'Doceira');
    expect(screen.queryByText(NAO_COPIOU)).not.toBeInTheDocument();
  });
});

describe('"Copiar código HTML" (S2 AC 3)', () => {
  it('[C64] copia o HTML do door 2 como texto e mostra "Código HTML copiado."', async () => {
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar código HTML');

    expect(writeText).toHaveBeenCalledTimes(1);
    const copiado = writeText.mock.calls[0][0] as string;
    expect(copiado.startsWith('<table cellpadding="0" cellspacing="0" border="0"')).toBe(true);
    // O mesmo texto passado pelo mesmo leitor de HTML dá o mesmo DOM da prévia, caractere a caractere.
    const lido = document.createElement('div');
    lido.innerHTML = copiado;
    expect(lido.innerHTML).toBe(previa().innerHTML);
    expect(write).not.toHaveBeenCalled();
    expect(status()).toHaveTextContent('Código HTML copiado.');
    expect(baixou(sendBeacon)).toHaveLength(1);
  });

  it('[C101] se o navegador recusa writeText, avisa que não copiou, sem o aviso de cópia e sem baixou', async () => {
    writeText.mockRejectedValue(new DOMException('negado', 'NotAllowedError'));
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar código HTML');
    expect(screen.getByRole('alert')).toHaveTextContent('Não conseguimos copiar o código HTML. Tente de novo.');
    expect(screen.queryByText('Código HTML copiado.')).not.toBeInTheDocument();
    expect(eventos(sendBeacon)).not.toContain('baixou');
  });

  it('[C101] sem navigator.clipboard, avisa que não copiou', async () => {
    Reflect.deleteProperty(navigator, 'clipboard');
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar código HTML');
    expect(screen.getByRole('alert')).toHaveTextContent('Não conseguimos copiar o código HTML. Tente de novo.');
    expect(eventos(sendBeacon)).not.toContain('baixou');
  });
});

describe('O aviso de cópia some com qualquer mudança (S2 AC 4)', () => {
  const mudancas: [string, () => void][] = [
    ['um campo de texto', () => digitar('Cargo ou profissão (opcional)', 'Doceira')],
    ['o modelo', () => fireEvent.click(screen.getByRole('radio', { name: 'Compacto' }))],
    ['a cor', () => fireEvent.click(screen.getByRole('radio', { name: 'Vinho' }))],
    ['a imagem', () => fireEvent.click(screen.getByRole('radio', { name: 'Sem imagem' }))],
  ];

  it.each(mudancas)('[C65] depois de "Copiar assinatura", mudar %s faz o aviso sumir', async (_nome, mudar) => {
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');
    expect(screen.getByText(COPIADA)).toBeInTheDocument();
    act(() => mudar());
    expect(screen.queryByText(COPIADA)).not.toBeInTheDocument();
  });

  it.each(mudancas)('[C65] depois de "Copiar código HTML", mudar %s faz o aviso sumir', async (_nome, mudar) => {
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar código HTML');
    expect(screen.getByText('Código HTML copiado.')).toBeInTheDocument();
    act(() => mudar());
    expect(screen.queryByText('Código HTML copiado.')).not.toBeInTheDocument();
  });

  it('[C66] se o campo muda enquanto a cópia não terminou, o aviso não aparece quando ela termina', async () => {
    let terminar: () => void = () => undefined;
    write.mockImplementation(() => new Promise<void>((resolver) => (terminar = resolver)));
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');
    expect(screen.queryByText(COPIADA)).not.toBeInTheDocument();

    digitar('Cargo ou profissão (opcional)', 'Doceira');
    await act(async () => terminar());

    expect(screen.queryByText(COPIADA)).not.toBeInTheDocument();
  });

  it('[C66] o mesmo vale para "Copiar código HTML" e para uma escolha de aparência', async () => {
    let terminar: () => void = () => undefined;
    writeText.mockImplementation(() => new Promise<void>((resolver) => (terminar = resolver)));
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar código HTML');
    fireEvent.click(screen.getByRole('radio', { name: 'Compacto' }));
    await act(async () => terminar());
    expect(screen.queryByText('Código HTML copiado.')).not.toBeInTheDocument();
  });

  it('[C66] sem mudança no meio, a cópia que termina depois mostra o aviso', async () => {
    let terminar: () => void = () => undefined;
    write.mockImplementation(() => new Promise<void>((resolver) => (terminar = resolver)));
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');
    await act(async () => terminar());
    expect(screen.getByText(COPIADA)).toBeInTheDocument();
  });
});

describe('Copiar duas vezes seguidas (S4 AC 7)', () => {
  it('[C100] deixa o aviso e a área de transferência como na primeira, e o baixou sai uma vez só', async () => {
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');
    const primeira = await partesCopiadas(write, 0);
    await clicar('Copiar assinatura');

    expect(write).toHaveBeenCalledTimes(2);
    expect(await partesCopiadas(write, 1)).toEqual(primeira);
    expect(screen.getAllByText(COPIADA)).toHaveLength(1);
    expect(baixou(sendBeacon)).toHaveLength(1);
  });

  it('[C100] "Copiar código HTML" duas vezes: mesmo texto, um aviso, um baixou', async () => {
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar código HTML');
    await clicar('Copiar código HTML');
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(writeText.mock.calls[1][0]).toBe(writeText.mock.calls[0][0]);
    expect(screen.getAllByText('Código HTML copiado.')).toHaveLength(1);
    expect(baixou(sendBeacon)).toHaveLength(1);
  });

  it('[C100] os dois botões juntos também mandam um baixou só', async () => {
    render(<AssinaturaView />);
    preencherAna();
    await clicar('Copiar assinatura');
    await clicar('Copiar código HTML');
    expect(baixou(sendBeacon)).toHaveLength(1);
  });
});
