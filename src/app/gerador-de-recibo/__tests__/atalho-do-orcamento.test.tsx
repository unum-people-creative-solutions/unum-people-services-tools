import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canvasQueAnota, quadroDaAssinatura, traco } from '@/test/quadro';
import {
  CHAVE_NEGOCIO,
  CHAVE_ORCAMENTO,
  campo,
  clicar,
  fixarHoje,
  guardado,
  guardar,
  NEGOCIO_DA_ANA,
  ORCAMENTO_DA_MARIA,
} from '@/test/orcamento';
import { abrir, CHAVE_RECIBO, RECIBO_DO_EXEMPLO } from '@/test/recibo';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn(() => new Promise(() => undefined)) }));

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const QUEM_PAGOU = () => screen.getByRole('region', { name: 'Quem pagou' });
const LINHA = 'Usar o último orçamento: nº 12, Maria José Souza, R$ 350,91';
const linha = () => screen.queryByText(LINHA);
const usar = () => clicar('Usar');
const doOrcamento = (parte: Record<string, unknown> = {}) => guardar(CHAVE_ORCAMENTO, { ...ORCAMENTO_DA_MARIA, ...parte });
const ITEM = (descricao: string, valorCentavos = 1000, quantidade = 1) => ({ descricao, quantidade, valorCentavos });
const referente = () => campo('Referente a').value;

describe('recibo: o atalho do último orçamento aparece (S3 AC 4)', () => {
  it('[C93] com o orçamento da Maria o bloco "Quem pagou" mostra a linha e o botão "Usar", no alto', () => {
    doOrcamento();
    abrir();
    const bloco = QUEM_PAGOU();
    const texto = within(bloco).getByText(LINHA);
    expect(within(bloco).getByRole('button', { name: 'Usar' })).toBeInTheDocument();
    // no alto: antes de "Nome de quem pagou"
    expect(texto.compareDocumentPosition(campo('Nome de quem pagou')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    ['10 % sobre R$ 389,90', {}, 'R$ 350,91'],
    ['R$ 50,00 em reais', { desconto: { tipo: 'reais', valor: 5000 } }, 'R$ 339,90'],
    ['sem desconto', { desconto: { tipo: 'reais', valor: 0 } }, 'R$ 389,90'],
  ])('[C93] o total é o da base, com o desconto: %s dá %s', (_nome, parte, total) => {
    doOrcamento(parte);
    abrir();
    expect(screen.getByText(`Usar o último orçamento: nº 12, Maria José Souza, ${total}`)).toBeInTheDocument();
  });
});

describe('recibo: o atalho não aparece (S3 AC 4)', () => {
  it('[C94] com `tools-orcamento:v1` ausente', () => {
    abrir();
    expect(screen.queryByText(/Usar o último orçamento/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Usar' })).toBeNull();
  });

  it.each([
    ['com JSON quebrado', '{'],
    ['com raiz que não é objeto (null)', 'null'],
    ['com raiz que não é objeto (5)', '5'],
    ['com raiz que não é objeto ([])', '[]'],
    ['com `cliente.nome` vazio', { ...ORCAMENTO_DA_MARIA, cliente: { ...ORCAMENTO_DA_MARIA.cliente, nome: '' } }],
    ['com `cliente.nome` só de espaços', { ...ORCAMENTO_DA_MARIA, cliente: { ...ORCAMENTO_DA_MARIA.cliente, nome: '   ' } }],
    ['com total 0 por itens de valor 0', { ...ORCAMENTO_DA_MARIA, itens: [ITEM('Conserto', 0), ITEM('Frete', 0)], desconto: { tipo: 'reais', valor: 0 } }],
    ['com total 0 por desconto de 100 %', { ...ORCAMENTO_DA_MARIA, desconto: { tipo: 'percentual', valor: 100 } }],
  ])('[C94] %s', (_nome, guardar_) => {
    guardar(CHAVE_ORCAMENTO, guardar_);
    abrir();
    expect(screen.queryByText(/Usar o último orçamento/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Usar' })).toBeNull();
  });
});

describe('recibo: "Usar" preenche o recibo (S3 AC 5)', () => {
  it('[C95] põe o cliente em "Quem pagou", o total em "Valor recebido" e as descrições em "Referente a", e grava as duas chaves', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    doOrcamento({
      itens: [...ORCAMENTO_DA_MARIA.itens, ITEM('Brinde', 0)],
      cliente: { nome: 'Maria José Souza', telefone: '11912345678', documento: '12345678909', endereco: 'Rua A, 10' },
    });
    abrir();
    usar();
    expect(campo('Nome de quem pagou').value).toBe('Maria José Souza');
    expect(campo('WhatsApp de quem pagou (opcional)').value).toBe('(11) 91234-5678');
    expect(campo('CPF ou CNPJ de quem pagou (opcional)').value).toBe('123.456.789-09');
    expect(campo('Endereço de quem pagou (opcional)').value).toBe('Rua A, 10');
    expect(campo('Valor recebido').value).toBe('R$ 350,91');
    expect(referente()).toBe('Cortina de linho sob medida, 2,80 m × 2,60 m; Instalação do trilho (orçamento nº 12)');
    expect(guardado(CHAVE_RECIBO)).toMatchObject({
      pagador: { nome: 'Maria José Souza', telefone: '11912345678', documento: '12345678909', endereco: 'Rua A, 10' },
      valorCentavos: 35091,
      referente: 'Cortina de linho sob medida, 2,80 m × 2,60 m; Instalação do trilho (orçamento nº 12)',
    });
    expect(guardado(CHAVE_NEGOCIO)).toMatchObject({ nome: 'Ateliê da Ana' });
  });

  it('[C95] um item com descrição vazia e valor fica de fora das descrições, ', () => {
    doOrcamento({ itens: [ITEM('', 5000), ITEM('Conserto', 5000)], desconto: { tipo: 'reais', valor: 0 } });
    abrir();
    usar();
    expect(referente()).toBe('Conserto (orçamento nº 12)');
  });

  it('[C95] sem nenhuma descrição, "Referente a" fica só com o número do orçamento', () => {
    doOrcamento({ itens: [ITEM('', 5000)], desconto: { tipo: 'reais', valor: 0 } });
    abrir();
    usar();
    expect(referente()).toBe('Orçamento nº 12');
  });

  it('[C96] com 50 itens de 200 caracteres "Referente a" fica com 200 e termina em "… (orçamento nº 12)"', () => {
    const itens = Array.from({ length: 50 }, (_, i) => ITEM(String(i % 10).repeat(200)));
    doOrcamento({ itens, desconto: { tipo: 'reais', valor: 0 } });
    abrir();
    usar();
    const texto = referente();
    expect(texto).toHaveLength(200);
    expect(texto.endsWith('… (orçamento nº 12)')).toBe(true);
    expect(texto.startsWith('0'.repeat(50))).toBe(true);
  });

  it.each([
    ['exatamente 200 caracteres não é cortado', 200 - ' (orçamento nº 12)'.length, false],
    ['201 caracteres é cortado', 201 - ' (orçamento nº 12)'.length, true],
  ])('[C96] um texto de %s', (_nome, tamanhoDasDescricoes, cortado) => {
    doOrcamento({ itens: [ITEM('x'.repeat(tamanhoDasDescricoes))], desconto: { tipo: 'reais', valor: 0 } });
    abrir();
    usar();
    const texto = referente();
    expect(texto).toHaveLength(200);
    expect(texto.includes('…')).toBe(cortado);
    expect(texto.endsWith(' (orçamento nº 12)')).toBe(true);
  });

  it.each([
    // o corte cai entre as duas metades do emoji: ele sai inteiro, e o texto fica com 199
    ['no meio de um emoji', 'a'.repeat(180), 'a'.repeat(180)],
    // o corte cai depois de um emoji inteiro: ele fica
    ['logo depois de um emoji', 'a'.repeat(179), `${'a'.repeat(179)}😀`],
  ])('[C96] o corte %s não deixa meio emoji antes do "…"', (_nome, comeco, antesDoCorte) => {
    doOrcamento({ itens: [ITEM(comeco + '😀'.repeat(20))], desconto: { tipo: 'reais', valor: 0 } });
    abrir();
    usar();
    const texto = referente();
    expect(texto).toBe(`${antesDoCorte}… (orçamento nº 12)`);
    expect(texto.length).toBeLessThanOrEqual(200);
  });

  it('[C97] só mexe nos campos que nomeia: número, data, forma, cidade, observações, quem assina, o negócio e a assinatura ficam', () => {
    canvasQueAnota();
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    guardar(CHAVE_RECIBO, { ...RECIBO_DO_EXEMPLO, numero: 9, proximoNumero: 10, data: '2026-12-01', forma: 'boleto', observacoes: 'Pago em duas vezes' });
    doOrcamento();
    abrir();
    traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);
    const antes = JSON.parse(JSON.stringify(guardado(CHAVE_RECIBO)));
    const negocioAntes = window.localStorage.getItem(CHAVE_NEGOCIO);
    usar();
    const depois = guardado(CHAVE_RECIBO);
    for (const chave of ['numero', 'proximoNumero', 'data', 'forma', 'cidade', 'observacoes', 'assinante']) {
      expect(depois[chave]).toEqual(antes[chave]);
    }
    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBe(negocioAntes);
    expect((campo('Recibo nº') as HTMLInputElement).value).toBe('9');
    expect(screen.getByRole('radio', { name: 'Boleto' })).toBeChecked();
    expect(campo('Observações (opcional)').value).toBe('Pago em duas vezes');
    expect(campo('Nome de quem assina (opcional)').value).toBe('Ana Paula Ribeiro');
    // a assinatura desenhada continua na prévia depois do "Usar"
    expect(screen.getByLabelText('Prévia do recibo').querySelectorAll('img').length).toBe(2);
  });

  it('[C98] depois de "Usar" a linha some, e não volta com "Novo recibo" nem com mudanças', () => {
    doOrcamento();
    abrir();
    usar();
    expect(linha()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Usar' })).toBeNull();
    fireEvent.change(campo('Nome de quem pagou'), { target: { value: 'Outra pessoa' } });
    expect(linha()).toBeNull();
    clicar('Novo recibo');
    expect(linha()).toBeNull();
  });

  it('[C98] a linha só volta quando a página abre de novo', () => {
    doOrcamento();
    const { unmount } = abrir();
    usar();
    expect(linha()).toBeNull();
    unmount();
    abrir();
    expect(linha()).toBeInTheDocument();
  });

  it('[C98] a página só lê `tools-orcamento:v1`: o texto guardado fica igual, byte a byte', () => {
    guardar(CHAVE_ORCAMENTO, `  ${JSON.stringify(ORCAMENTO_DA_MARIA)}\n`);
    const antes = window.localStorage.getItem(CHAVE_ORCAMENTO);
    abrir();
    usar();
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBe(antes);
    fireEvent.change(campo('Referente a'), { target: { value: 'outra coisa' } });
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBe(antes);
    clicar('Novo recibo');
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBe(antes);
  });
});
