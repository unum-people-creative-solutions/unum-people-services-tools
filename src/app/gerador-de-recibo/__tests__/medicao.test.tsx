import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ferramenta } from '@/hooks/useMedicao';
import { desenharPdf } from '@/utils/documentos/pdf';
import { baixarArquivo } from '@/utils/qr/arquivo';
import { botao, CHAVE_NEGOCIO, clicar, digitar, guardar, NEGOCIO_DA_ANA, ORCAMENTO_DA_MARIA, CHAVE_ORCAMENTO } from '@/test/orcamento';
import { desligarMedicao, enviados, ligarMedicao } from '@/test/medicao';
import { canvasQueAnota, quadroDaAssinatura, traco } from '@/test/quadro';
import { abrir, CHAVE_RECIBO, RECIBO_DO_EXEMPLO } from '@/test/recibo';
import Page from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn() }));
vi.mock('@/utils/qr/arquivo', async (original) => ({
  ...(await original<typeof import('@/utils/qr/arquivo')>()),
  baixarArquivo: vi.fn(),
}));
// A leitura da imagem do logo: o jsdom não abre imagem.
vi.mock('@/utils/qr/logo', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('@/utils/qr/logo')>()),
  lerLogo: vi.fn(),
}));

const BYTES = new Uint8Array([37, 80, 68, 70, 45]);

let sendBeacon: ReturnType<typeof ligarMedicao>;
const eventos = () => enviados(sendBeacon).map((e) => `${e.f}:${e.e}`);

const andar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(2026, 11, 19, 10, 0, 0));
  vi.mocked(desenharPdf).mockReset().mockResolvedValue(BYTES);
  vi.mocked(baixarArquivo).mockReset();
  sendBeacon = ligarMedicao();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'canShare');
  Reflect.deleteProperty(navigator, 'share');
  desligarMedicao();
});

const guardarTudo = () => {
  guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
  guardar(CHAVE_RECIBO, RECIBO_DO_EXEMPLO);
};
const abrirDetalhes = (titulo: string) => {
  const detalhes = screen.getByText(titulo).closest('details') as HTMLDetailsElement;
  detalhes.setAttribute('open', '');
  fireEvent(detalhes, new Event('toggle'));
};
const area = () => within(screen.getByRole('region', { name: 'Seu recibo' }));
const trocarLogo = () => {
  const entrada = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(entrada, { target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] } });
};
const assinar = () => traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);

describe('recibo: a medição da página (S4 AC 7)', () => {
  it('[C107] o corpo enviado leva f "recibo", e o nome está no tipo Ferramenta', () => {
    const nome: Ferramenta = 'recibo';
    abrir();
    expect(enviados(sendBeacon)[0]).toEqual({ f: nome, e: 'visita' });
  });

  it('[C108] marca visita uma vez ao abrir, mesmo ao renderizar de novo e com dados guardados', () => {
    guardarTudo();
    const { rerender } = abrir();
    rerender(<></>);
    expect(eventos().filter((e) => e === 'recibo:visita')).toHaveLength(1);
  });

  const CAMPOS: [string, () => void][] = [
    ['Nome do negócio', () => digitar('Nome do negócio', 'Ana')],
    ['CPF ou CNPJ (opcional)', () => digitar('CPF ou CNPJ (opcional)', '12345678901')],
    ['WhatsApp (opcional)', () => digitar('WhatsApp (opcional)', '11987654321')],
    ['E-mail (opcional)', () => digitar('E-mail (opcional)', 'a@b.com')],
    ['Endereço (opcional)', () => digitar('Endereço (opcional)', 'Rua A')],
    ['Chave Pix (opcional)', () => digitar('Chave Pix (opcional)', 'chave')],
    ['Escolher logo (opcional)', trocarLogo],
    ['Nome de quem pagou', () => digitar('Nome de quem pagou', 'Maria')],
    ['WhatsApp de quem pagou (opcional)', () => digitar('WhatsApp de quem pagou (opcional)', '11912345678')],
    ['CPF ou CNPJ de quem pagou (opcional)', () => digitar('CPF ou CNPJ de quem pagou (opcional)', '12345678909')],
    ['Endereço de quem pagou (opcional)', () => digitar('Endereço de quem pagou (opcional)', 'Rua B')],
    ['Valor recebido', () => digitar('Valor recebido', '150')],
    ['Referente a', () => digitar('Referente a', 'Conserto')],
    ['Forma de pagamento', () => fireEvent.click(screen.getByRole('radio', { name: 'Boleto' }))],
    ['Recibo nº', () => digitar('Recibo nº', '5')],
    ['Data do pagamento', () => digitar('Data do pagamento', '2026-12-30')],
    ['Cidade (opcional)', () => digitar('Cidade (opcional)', 'Campinas - SP')],
    ['Observações (opcional)', () => digitar('Observações (opcional)', 'Obs')],
    ['Nome de quem assina (opcional)', () => digitar('Nome de quem assina (opcional)', 'Ana Paula')],
  ];

  it('[C109] a tabela tem os 19 campos', () => {
    expect(CAMPOS).toHaveLength(19);
  });

  it.each(CAMPOS)('[C109] mexer em "%s" marca comecou, uma vez', async (nome, mexer) => {
    if (nome === 'Escolher logo (opcional)') {
      const { lerLogo } = await import('@/utils/qr/logo');
      vi.mocked(lerLogo).mockResolvedValue({ dataUrl: 'data:image/jpeg;base64,/9j/4AAQ', imagem: new Image(), largura: 100, altura: 100 });
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,UE5H');
    }
    abrir();
    if (nome === 'Escolher logo (opcional)') clicar('Escolher logo (opcional)');
    expect(eventos()).toEqual(['recibo:visita']);
    mexer();
    await andar(0);
    mexer();
    await andar(0);
    expect(eventos()).toEqual(['recibo:visita', 'recibo:comecou']);
  });

  it('[C109] restaurar do aparelho não marca comecou', async () => {
    guardarTudo();
    abrir();
    await andar(600);
    expect(eventos()).not.toContain('recibo:comecou');
  });

  it('[C110] o "Usar" do atalho marca comecou', () => {
    guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA);
    abrir();
    expect(eventos()).toEqual(['recibo:visita']);
    clicar('Usar');
    expect(eventos()).toEqual(['recibo:visita', 'recibo:comecou']);
  });

  it('[C110] o primeiro traço da assinatura marca comecou, uma vez, mesmo com o recibo ainda sem estar pronto', () => {
    canvasQueAnota();
    abrir();
    assinar();
    assinar();
    expect(eventos()).toEqual(['recibo:visita', 'recibo:comecou']);
  });

  it('[C111] marca resultado quando o recibo fica pronto depois do comecou, uma vez só', () => {
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome de quem pagou', 'Maria');
    digitar('Valor recebido', '150');
    expect(eventos()).toEqual(['recibo:visita', 'recibo:comecou']);
    digitar('Referente a', 'Conserto');
    expect(eventos()).toEqual(['recibo:visita', 'recibo:comecou', 'recibo:resultado']);
    // Apagar um campo obrigatório e voltar a ficar pronto não conta de novo na mesma carga.
    digitar('Nome de quem pagou', '');
    digitar('Nome de quem pagou', 'Maria');
    expect(eventos().filter((e) => e === 'recibo:resultado')).toHaveLength(1);
  });

  it('[C111] não marca resultado quando o recibo já estava pronto ao abrir, mesmo depois de a pessoa mexer', async () => {
    guardarTudo();
    abrir();
    await andar(600);
    digitar('Observações (opcional)', 'Entrega na sexta');
    expect(eventos()).toEqual(['recibo:visita', 'recibo:comecou']);
  });

  it('[C111] não marca resultado quando o recibo fica pronto sem a pessoa ter mexido', async () => {
    guardarTudo();
    abrir();
    await andar(1200);
    expect(eventos()).not.toContain('recibo:resultado');
  });

  it('[C112] marca guia ao abrir "Como fazer um recibo que vale", uma vez só', () => {
    render(<Page />);
    abrirDetalhes('Como fazer um recibo que vale');
    abrirDetalhes('Como fazer um recibo que vale');
    expect(eventos().filter((e) => e === 'recibo:guia')).toHaveLength(1);
  });

  it('[C113] marca convite no clique com o botão esquerdo', () => {
    abrir();
    const link = screen.getByRole('link', { name: 'Criar minha página' });
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    fireEvent.click(link);
    expect(eventos().filter((e) => e === 'recibo:convite')).toHaveLength(1);
  });

  it('[C113] marca convite no clique com o botão do meio', () => {
    abrir();
    fireEvent(screen.getByRole('link', { name: 'Criar minha página' }), new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    expect(eventos().filter((e) => e === 'recibo:convite')).toHaveLength(1);
  });

  it('[C113] o botão direito não marca convite', () => {
    abrir();
    fireEvent(screen.getByRole('link', { name: 'Criar minha página' }), new MouseEvent('auxclick', { bubbles: true, button: 2 }));
    expect(eventos()).not.toContain('recibo:convite');
  });

  it('[C114] baixou sai uma vez por carga, mesmo depois de baixar, compartilhar e mandar o resumo', async () => {
    const share = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: share });
    vi.spyOn(window, 'open').mockReturnValue(null);
    guardarTudo();
    abrir();
    await andar(600);
    fireEvent.click(area().getByRole('button', { name: 'Baixar PDF' }));
    await andar(0);
    fireEvent.click(area().getByRole('button', { name: 'Compartilhar PDF' }));
    await andar(0);
    fireEvent.click(area().getByRole('button', { name: 'Mandar resumo no WhatsApp' }));
    await andar(0);
    expect(eventos().filter((e) => e === 'recibo:baixou')).toHaveLength(1);
  });

  it('[C114] quem volta com o recibo guardado e só baixa o PDF conta visita e baixou, e nenhum outro', async () => {
    guardarTudo();
    abrir();
    await andar(600);
    fireEvent.click(botao('Baixar PDF'));
    await andar(0);
    expect(eventos()).toEqual(['recibo:visita', 'recibo:baixou']);
  });

  it('[C120] com os dois dados guardados e completos, a página abre resumida, desenha o PDF sozinha e só marca visita', async () => {
    guardarTudo();
    abrir();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Nome do negócio')).not.toBeInTheDocument();
    expect(desenharPdf).not.toHaveBeenCalled();
    await andar(600);
    expect(desenharPdf).toHaveBeenCalledTimes(1);
    expect(area().getByRole('button', { name: 'Baixar PDF' })).toBeEnabled();
    expect(eventos()).toEqual(['recibo:visita']);
  });
});
