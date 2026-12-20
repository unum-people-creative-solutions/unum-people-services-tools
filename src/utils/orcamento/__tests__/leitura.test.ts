import { describe, expect, it } from 'vitest';
import { lerOrcamentoDoTexto, orcamentoPadrao } from '../armazenamento';

const HOJE = '2026-12-19';
const PADRAO = orcamentoPadrao(HOJE);
const ITEM_VAZIO = { descricao: '', quantidade: 1, valorCentavos: 0 };
const ler = (valor: unknown) => lerOrcamentoDoTexto(typeof valor === 'string' ? valor : JSON.stringify(valor), HOJE);

describe('O padrão da primeira visita (S1 AC 12)', () => {
  it('[C41] é o orçamento nº 1, de hoje, para 15 dias, só com Pix, um item vazio e desconto em R$ de 0', () => {
    expect(PADRAO).toEqual({
      numero: 1,
      proximoNumero: 2,
      emissao: HOJE,
      validadeDias: 15,
      cliente: { nome: '', telefone: '', documento: '', endereco: '' },
      itens: [ITEM_VAZIO],
      desconto: { tipo: 'reais', valor: 0 },
      formas: ['pix'],
      condicoes: '',
      prazo: '',
      observacoes: '',
    });
  });

  it('[C41] sem texto guardado a leitura devolve o padrão', () => {
    expect(lerOrcamentoDoTexto(null, HOJE)).toEqual(PADRAO);
  });
});

describe('Leitura tolerante do orçamento (S1 AC 16)', () => {
  it('[C41] um orçamento inteiro e válido volta como está', () => {
    const inteiro = {
      numero: 12,
      proximoNumero: 13,
      emissao: '2026-12-01',
      validadeDias: 30,
      cliente: { nome: 'Maria José Souza', telefone: '11912345678', documento: '12345678909', endereco: 'Rua A, 1' },
      itens: [
        { descricao: 'Cortina', quantidade: 2, valorCentavos: 15000 },
        { descricao: 'Trilho', quantidade: 2.5, valorCentavos: 8990 },
      ],
      desconto: { tipo: 'percentual', valor: 7.5 },
      formas: ['credito', 'pix'],
      condicoes: '50% na aprovação',
      prazo: '10 dias úteis',
      observacoes: 'Linha 1\nLinha 2',
    };
    expect(ler(inteiro)).toEqual(inteiro);
  });

  it('[C41] itens que não é lista abre com um item vazio e mantém os 15 dias', () => {
    const lido = ler({ itens: 'x', validadeDias: 15 });
    expect(lido.itens).toEqual([ITEM_VAZIO]);
    expect(lido.validadeDias).toBe(15);
  });

  it('[C41] lista de itens vazia abre com um item vazio', () => {
    expect(ler({ itens: [] }).itens).toEqual([ITEM_VAZIO]);
  });

  it('[C41] desconto com tipo desconhecido abre em R$ de 0', () => {
    expect(ler({ desconto: { tipo: 'outro', valor: 5 } }).desconto).toEqual({ tipo: 'reais', valor: 0 });
  });

  it.each([['{'], ['']])('[C41] JSON quebrado (%j) abre o orçamento vazio', (texto) => {
    expect(lerOrcamentoDoTexto(texto, HOJE)).toEqual(PADRAO);
  });

  it.each([['null'], ['5'], ['[]'], ['"texto"'], ['true']])('[C41] valor raiz %s abre o orçamento vazio', (texto) => {
    expect(lerOrcamentoDoTexto(texto, HOJE)).toEqual(PADRAO);
  });

  it.each([[20], [0], ['15'], [null]])('[C41] validadeDias %j volta a 15', (validadeDias) => {
    expect(ler({ validadeDias }).validadeDias).toBe(15);
  });

  it.each([7, 15, 30, 60])('[C41] validadeDias %i é aceito', (validadeDias) => {
    expect(ler({ validadeDias }).validadeDias).toBe(validadeDias);
  });

  it('[C41] formas com um id desconhecido perde só esse id', () => {
    expect(ler({ formas: ['pix', 'cripto', 'boleto'] }).formas).toEqual(['pix', 'boleto']);
  });

  it.each([['pix'], [5], [{ 0: 'pix' }], [null]])('[C41] formas %j, que não é lista, volta a só Pix', (formas) => {
    expect(ler({ formas }).formas).toEqual(['pix']);
  });

  it('[C41] formas com a lista vazia continua vazia (a pessoa desmarcou todas)', () => {
    expect(ler({ formas: [] }).formas).toEqual([]);
  });

  it.each([[1.5], [-100], ['150'], [null], [Number.NaN]])('[C41] valorCentavos %j vira 0', (valorCentavos) => {
    const lido = ler({ itens: [{ descricao: 'a', quantidade: 1, valorCentavos }] });
    expect(lido.itens).toEqual([{ descricao: 'a', quantidade: 1, valorCentavos: 0 }]);
  });

  it.each([[0], ['2'], [null], [-3]])('[C41] quantidade %j vira 1', (quantidade) => {
    const lido = ler({ itens: [{ descricao: 'a', quantidade, valorCentavos: 100 }] });
    expect(lido.itens[0].quantidade).toBe(1);
  });

  it('[C41] 60 itens guardados abrem com os 50 primeiros', () => {
    const itens = Array.from({ length: 60 }, (_, i) => ({ descricao: `item ${i + 1}`, quantidade: 1, valorCentavos: 100 }));
    const lido = ler({ itens });
    expect(lido.itens).toHaveLength(50);
    expect(lido.itens[49].descricao).toBe('item 50');
  });

  it('[C41] a descrição de um item que não é texto vira vazia', () => {
    expect(ler({ itens: [{ descricao: 5, quantidade: 1, valorCentavos: 0 }] }).itens[0].descricao).toBe('');
  });

  it.each([[0], [1000000], ['12'], [1.5], [null], [-1]])('[C41] numero %j abre com 1 e proximoNumero 2', (numero) => {
    const lido = ler({ numero });
    expect(lido.numero).toBe(1);
    expect(lido.proximoNumero).toBe(2);
  });

  it('[C41] numero válido sem proximoNumero abre com o seguinte', () => {
    const lido = ler({ numero: 40 });
    expect(lido.numero).toBe(40);
    expect(lido.proximoNumero).toBe(41);
  });

  it.each([['ontem'], ['2026-13-01'], ['2026-02-30'], [20261219], [null]])('[C41] emissao %j abre com a data de hoje', (emissao) => {
    expect(ler({ emissao }).emissao).toBe(HOJE);
  });

  it('[C41] campo de texto do cliente que não é texto vira vazio, sem tirar os outros', () => {
    const lido = ler({ cliente: { nome: 7, telefone: '11912345678' } });
    expect(lido.cliente).toEqual({ nome: '', telefone: '11912345678', documento: '', endereco: '' });
  });

  it('[C41] cliente que não é objeto abre vazio', () => {
    expect(ler({ cliente: 'Maria' }).cliente).toEqual(PADRAO.cliente);
  });

  it('[C41] condicoes, prazo e observacoes que não são texto viram vazios', () => {
    const lido = ler({ condicoes: 1, prazo: null, observacoes: [] });
    expect([lido.condicoes, lido.prazo, lido.observacoes]).toEqual(['', '', '']);
  });
});

describe('O desconto guardado (door 6)', () => {
  const desconto = (valor: unknown) => ler({ desconto: valor }).desconto;

  it('[C117] em reais o valor são centavos inteiros', () => {
    expect(desconto({ tipo: 'reais', valor: 1000 })).toEqual({ tipo: 'reais', valor: 1000 });
  });

  it.each([[12.5], [-100], ['1000'], [null]])('[C117] em reais o valor %j volta a 0', (valor) => {
    expect(desconto({ tipo: 'reais', valor })).toEqual({ tipo: 'reais', valor: 0 });
  });

  it('[C117] em percentual o valor tem casas', () => {
    expect(desconto({ tipo: 'percentual', valor: 7.5 })).toEqual({ tipo: 'percentual', valor: 7.5 });
  });

  it.each([[-1], ['10'], [null]])('[C117] em percentual o valor %j volta a 0', (valor) => {
    expect(desconto({ tipo: 'percentual', valor })).toEqual({ tipo: 'percentual', valor: 0 });
  });
});
