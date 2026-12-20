import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AssinaturaView from '../AssinaturaView';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const CHAVE = 'tools-assinatura-email:v1';
const COPIADA = 'Assinatura copiada. Agora cole no seu e-mail.';
const NAO_COPIOU =
  'Não conseguimos copiar. Selecione a assinatura na prévia e copie com Ctrl+C. No celular, toque e segure.';
const VAZIA = 'Sua assinatura aparece aqui. Comece pelo seu nome.';

type Estado = 'vazia' | 'pronta' | 'copiada' | 'falhou ao copiar';

/** O estado que a pessoa vê: a prévia vazia, a assinatura pronta, o aviso de cópia ou o de falha. */
function estadoDaPagina(): Estado {
  const temAssinatura = screen.queryByTestId('assinatura') !== null;
  if (!temAssinatura) {
    expect(screen.getByText(VAZIA)).toBeInTheDocument();
    return 'vazia';
  }
  if (screen.queryByText(NAO_COPIOU)) return 'falhou ao copiar';
  if (screen.queryByText(COPIADA)) return 'copiada';
  return 'pronta';
}

const digitar = (rotulo: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const copiar = () =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copiar assinatura' }));
  });

let write: ReturnType<typeof vi.fn>;
let execCommand: ReturnType<typeof vi.fn>;

class FakeClipboardItem {
  constructor(public dados: Record<string, Blob>) {}
}

beforeEach(() => {
  window.localStorage.clear();
  write = vi.fn(() => Promise.resolve());
  execCommand = vi.fn(() => true);
  vi.stubGlobal('ClipboardItem', FakeClipboardItem);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { write, writeText: vi.fn(() => Promise.resolve()) },
  });
  Object.defineProperty(document, 'execCommand', { configurable: true, writable: true, value: execCommand });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(document, 'execCommand');
});

const guardado = (nome: string) =>
  window.localStorage.setItem(
    CHAVE,
    JSON.stringify({ campos: { nome }, modelo: 'classico', cor: '#0a1c82', imagem: 'iniciais' }),
  );

// As 8 transições do diagrama de estados do plano.
const TRANSICOES: [string, Estado, Estado, () => unknown][] = [
  ['primeira visita -> vazia', 'vazia', 'vazia', () => undefined],
  ['restaurou nome válido -> pronta', 'pronta', 'pronta', () => undefined],
  ['vazia -> pronta (nome válido)', 'vazia', 'pronta', () => digitar('Nome', 'Ana Souza')],
  ['pronta -> vazia (nome apagado)', 'pronta', 'vazia', () => digitar('Nome', '')],
  ['pronta -> copiada (Copiar assinatura)', 'pronta', 'copiada', copiar],
  ['copiada -> pronta (qualquer mudança no formulário)', 'copiada', 'pronta', () => digitar('Cargo ou profissão (opcional)', 'Confeiteira')],
  [
    'pronta -> falhou ao copiar (o navegador recusou)',
    'pronta',
    'falhou ao copiar',
    () => {
      write.mockRejectedValue(new DOMException('negado', 'NotAllowedError'));
      execCommand.mockImplementation(() => false);
      return copiar();
    },
  ],
  [
    'falhou ao copiar -> copiada (copiar de novo)',
    'falhou ao copiar',
    'copiada',
    () => {
      write.mockResolvedValue(undefined);
      execCommand.mockImplementation(() => true);
      return copiar();
    },
  ],
];

// Como chegar ao estado de partida de cada transição, só pelo que a pessoa faz.
async function chegarEm(estado: Estado, restaurado: boolean) {
  if (restaurado) guardado('Ana Souza');
  render(<AssinaturaView />);
  if (restaurado) return;
  if (estado === 'vazia') return;
  digitar('Nome', 'Ana Souza');
  if (estado === 'copiada') await copiar();
  if (estado === 'falhou ao copiar') {
    write.mockRejectedValue(new DOMException('negado', 'NotAllowedError'));
    execCommand.mockImplementation(() => false);
    await copiar();
  }
}

describe('Os estados da página (diagrama do plano)', () => {
  it.each(TRANSICOES)('[C98] %s', async (nome, de, para, agir) => {
    await chegarEm(de, nome.startsWith('restaurou'));
    expect(estadoDaPagina()).toBe(de);
    await agir();
    expect(estadoDaPagina()).toBe(para);
  });
});
