import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { desenharPdf } from '@/utils/documentos/pdf';
import { baixarArquivo } from '@/utils/qr/arquivo';
import {
  abrir,
  CHAVE_NEGOCIO,
  CHAVE_ORCAMENTO,
  clicar,
  descricao,
  digitar,
  escolher,
  guardar,
  NEGOCIO_DA_ANA,
  ORCAMENTO_DA_MARIA,
  quantidade,
  valorUnitario,
} from '@/test/orcamento';
import { desligarMedicao, enviados, ligarMedicao } from '@/test/medicao';
import Page from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn() }));
vi.mock('@/utils/qr/arquivo', async (original) => ({
  ...(await original<typeof import('@/utils/qr/arquivo')>()),
  baixarArquivo: vi.fn(),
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
  guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA);
};
const abrirDetalhes = (titulo: string) => {
  const detalhes = screen.getByText(titulo).closest('details') as HTMLDetailsElement;
  detalhes.setAttribute('open', '');
  fireEvent(detalhes, new Event('toggle'));
};

describe('orcamento: a medição da página (S4 AC 7)', () => {
  it('[C104] o corpo enviado leva f "orcamento"', () => {
    abrir();
    expect(enviados(sendBeacon)[0]).toEqual({ f: 'orcamento', e: 'visita' });
  });

  it('[C105] marca visita uma vez ao abrir, mesmo ao renderizar de novo e com dados guardados', () => {
    guardarTudo();
    const { rerender } = abrir();
    rerender(<></>);
    expect(eventos().filter((e) => e === 'orcamento:visita')).toHaveLength(1);
  });

  const CAMPOS: [string, () => void][] = [
    ['Nome do negócio', () => digitar('Nome do negócio', 'Ana')],
    ['CPF ou CNPJ (opcional)', () => digitar('CPF ou CNPJ (opcional)', '12345678901')],
    ['WhatsApp (opcional)', () => digitar('WhatsApp (opcional)', '11987654321')],
    ['E-mail (opcional)', () => digitar('E-mail (opcional)', 'a@b.com')],
    ['Endereço (opcional)', () => digitar('Endereço (opcional)', 'Rua A')],
    ['Chave Pix (opcional)', () => digitar('Chave Pix (opcional)', 'chave')],
    ['Nome do cliente', () => digitar('Nome do cliente', 'Maria')],
    ['WhatsApp do cliente (opcional)', () => digitar('WhatsApp do cliente (opcional)', '11912345678')],
    ['CPF ou CNPJ do cliente (opcional)', () => digitar('CPF ou CNPJ do cliente (opcional)', '12345678901')],
    ['Endereço do cliente (opcional)', () => digitar('Endereço do cliente (opcional)', 'Rua B')],
    ['Descrição', () => fireEvent.change(descricao(1), { target: { value: 'Conserto' } })],
    ['Qtd.', () => fireEvent.change(quantidade(1), { target: { value: '2' } })],
    ['Valor unitário', () => fireEvent.change(valorUnitario(1), { target: { value: '10' } })],
    ['Desconto (opcional)', () => digitar('Desconto (opcional)', '5')],
    ['% do desconto', () => escolher('%')],
    ['Orçamento nº', () => digitar('Orçamento nº', '5')],
    ['Data', () => digitar('Data', '2026-12-30')],
    ['Válido por', () => escolher('30 dias')],
    ['Formas de pagamento', () => fireEvent.click(screen.getByRole('checkbox', { name: 'Boleto' }))],
    ['Condições de pagamento (opcional)', () => digitar('Condições de pagamento (opcional)', '50%')],
    ['Prazo de entrega (opcional)', () => digitar('Prazo de entrega (opcional)', '10 dias')],
    ['Observações (opcional)', () => digitar('Observações (opcional)', 'Obs')],
  ];

  it('[C106] a tabela tem os 22 campos', () => {
    expect(CAMPOS).toHaveLength(22);
  });

  it.each(CAMPOS)('[C106] mexer em "%s" marca comecou, uma vez', (_nome, mexer) => {
    abrir();
    expect(eventos()).toEqual(['orcamento:visita']);
    mexer();
    mexer();
    expect(eventos()).toEqual(['orcamento:visita', 'orcamento:comecou']);
  });

  it('[C106] restaurar do aparelho não marca comecou', async () => {
    guardarTudo();
    abrir();
    await andar(600);
    expect(eventos()).not.toContain('orcamento:comecou');
  });

  it('[C107] marca resultado quando o orçamento fica pronto depois do comecou, uma vez só', async () => {
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome do cliente', 'Maria');
    fireEvent.change(descricao(1), { target: { value: 'Conserto' } });
    expect(eventos()).toEqual(['orcamento:visita', 'orcamento:comecou']);
    fireEvent.change(valorUnitario(1), { target: { value: '150' } });
    expect(eventos()).toEqual(['orcamento:visita', 'orcamento:comecou', 'orcamento:resultado']);
    // Apagar um campo obrigatório e voltar a ficar pronto não conta de novo na mesma carga.
    digitar('Nome do cliente', '');
    digitar('Nome do cliente', 'Maria');
    expect(eventos().filter((e) => e === 'orcamento:resultado')).toHaveLength(1);
  });

  it('[C107] não marca resultado quando o orçamento já estava pronto ao abrir, mesmo depois de a pessoa mexer', async () => {
    guardarTudo();
    abrir();
    await andar(600);
    digitar('Observações (opcional)', 'Entrega na sexta');
    expect(eventos()).toEqual(['orcamento:visita', 'orcamento:comecou']);
  });

  it('[C107] marca resultado quando a pessoa deixa de estar pronta e volta a estar, depois do comecou', async () => {
    guardarTudo();
    abrir();
    digitar('Nome do cliente', '');
    digitar('Nome do cliente', 'Maria');
    expect(eventos()).toEqual(['orcamento:visita', 'orcamento:comecou', 'orcamento:resultado']);
  });

  it('[C108] marca guia ao abrir "Como fazer um orçamento que o cliente aprova", uma vez só', () => {
    render(<Page />);
    abrirDetalhes('Como fazer um orçamento que o cliente aprova');
    abrirDetalhes('Como fazer um orçamento que o cliente aprova');
    expect(eventos().filter((e) => e === 'orcamento:guia')).toHaveLength(1);
  });

  it('[C109] marca convite no clique com o botão esquerdo', () => {
    abrir();
    const link = screen.getByRole('link', { name: 'Criar minha página' });
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    fireEvent.click(link);
    expect(eventos().filter((e) => e === 'orcamento:convite')).toHaveLength(1);
  });

  it('[C109] marca convite no clique com o botão do meio', () => {
    abrir();
    fireEvent(screen.getByRole('link', { name: 'Criar minha página' }), new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    expect(eventos().filter((e) => e === 'orcamento:convite')).toHaveLength(1);
  });

  it('[C109] o botão direito não marca convite', () => {
    abrir();
    fireEvent(screen.getByRole('link', { name: 'Criar minha página' }), new MouseEvent('auxclick', { bubbles: true, button: 2 }));
    expect(eventos()).not.toContain('orcamento:convite');
  });

  it('[C110] baixou sai uma vez por carga, mesmo depois de baixar, compartilhar e mandar o resumo', async () => {
    const share = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: share });
    vi.spyOn(window, 'open').mockReturnValue(null);
    guardarTudo();
    abrir();
    await andar(600);
    const area = within(screen.getByRole('region', { name: 'Seu orçamento' }));
    fireEvent.click(area.getByRole('button', { name: 'Baixar PDF' }));
    await andar(0);
    fireEvent.click(area.getByRole('button', { name: 'Compartilhar PDF' }));
    await andar(0);
    fireEvent.click(area.getByRole('button', { name: 'Mandar resumo no WhatsApp' }));
    await andar(0);
    expect(eventos().filter((e) => e === 'orcamento:baixou')).toHaveLength(1);
  });

  it('[C110] quem volta com o orçamento guardado e só baixa o PDF conta visita e baixou, e nenhum outro', async () => {
    guardarTudo();
    abrir();
    await andar(600);
    clicar('Baixar PDF');
    await andar(0);
    expect(eventos()).toEqual(['orcamento:visita', 'orcamento:baixou']);
  });

  it('[C116] com os dois dados guardados e completos, a página abre resumida, desenha o PDF sozinha e só marca visita', async () => {
    guardarTudo();
    abrir();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Nome do negócio')).not.toBeInTheDocument();
    expect(desenharPdf).not.toHaveBeenCalled();
    await andar(600);
    expect(desenharPdf).toHaveBeenCalledTimes(1);
    expect(within(screen.getByRole('region', { name: 'Seu orçamento' })).getByRole('button', { name: 'Baixar PDF' })).toBeEnabled();
    expect(eventos()).toEqual(['orcamento:visita']);
  });
});
