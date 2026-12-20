import { describe, expect, it } from 'vitest';
import { NEGOCIO_PADRAO, type Negocio } from '@/utils/documentos/negocio';
import { orcamentoPadrao, type Orcamento } from '@/utils/orcamento/armazenamento';
import { oQueFalta } from '@/utils/orcamento/documento';

const NEGOCIO: Negocio = { ...NEGOCIO_PADRAO, nome: 'Ateliê da Ana' };
const ITEM_COMPLETO = { descricao: 'Instalação do trilho', quantidade: 1, valorCentavos: 8990 };
const ITEM_VAZIO = { descricao: '', quantidade: 1, valorCentavos: 0 };

const orcamento = (parte: Partial<Orcamento> = {}): Orcamento => ({
  ...orcamentoPadrao('2026-12-19'),
  cliente: { nome: 'Maria José Souza', telefone: '', documento: '', endereco: '' },
  itens: [ITEM_COMPLETO],
  ...parte,
});
const cliente = (nome: string) => ({ nome, telefone: '', documento: '', endereco: '' });
const pronto = (negocio: Negocio, o: Orcamento) => oQueFalta(negocio, o).length === 0;

describe('orcamento: quando o orçamento fica pronto (S2 AC 1)', () => {
  it('[C48] fica pronto com nome do negócio de 2 caracteres, nome do cliente e um item com descrição e valor', () => {
    expect(pronto({ ...NEGOCIO_PADRAO, nome: 'Jo' }, orcamento())).toBe(true);
    expect(pronto(NEGOCIO, orcamento())).toBe(true);
  });

  it.each<[string, Negocio, Orcamento]>([
    ['nome do negócio de 1 caractere', { ...NEGOCIO, nome: 'A' }, orcamento()],
    ['nome do negócio vazio', { ...NEGOCIO, nome: '' }, orcamento()],
    ['nome do negócio só de espaços', { ...NEGOCIO, nome: '    ' }, orcamento()],
    ['nome do cliente vazio', NEGOCIO, orcamento({ cliente: cliente('') })],
    ['nome do cliente só de espaços', NEGOCIO, orcamento({ cliente: cliente('   ') })],
    ['nenhum item', NEGOCIO, orcamento({ itens: [] })],
    ['só item sem descrição e com valor 0', NEGOCIO, orcamento({ itens: [ITEM_VAZIO] })],
    ['item com valor e sem descrição', NEGOCIO, orcamento({ itens: [{ ...ITEM_COMPLETO, descricao: '' }] })],
    ['item com descrição e valor 0', NEGOCIO, orcamento({ itens: [{ ...ITEM_COMPLETO, valorCentavos: 0 }] })],
    ['e-mail inválido com o resto completo', { ...NEGOCIO, email: 'ana@ateliedaana' }, orcamento()],
  ])('[C48] não fica pronto com %s', (_caso, negocio, o) => {
    expect(pronto(negocio, o)).toBe(false);
  });

  it('[C48] o nome do negócio conta sem os espaços das pontas: " A " não basta', () => {
    expect(pronto({ ...NEGOCIO, nome: ' A ' }, orcamento())).toBe(false);
  });

  it('[C48] um item vazio ao lado de um item completo é ignorado e não tira o pronto, antes ou depois dele', () => {
    expect(pronto(NEGOCIO, orcamento({ itens: [ITEM_COMPLETO, ITEM_VAZIO] }))).toBe(true);
    expect(pronto(NEGOCIO, orcamento({ itens: [ITEM_VAZIO, ITEM_COMPLETO] }))).toBe(true);
  });

  it('[C48] cada erro da S1-11 tira o pronto: desconto, quantidade, valor, documento, WhatsApp e e-mail', () => {
    expect(pronto(NEGOCIO, orcamento({ desconto: { tipo: 'percentual', valor: 100.01 } }))).toBe(false);
    expect(pronto(NEGOCIO, orcamento({ itens: [{ ...ITEM_COMPLETO, quantidade: 100000 }] }))).toBe(false);
    expect(pronto(NEGOCIO, orcamento({ itens: [{ ...ITEM_COMPLETO, valorCentavos: 1_000_000_000 }] }))).toBe(false);
    expect(pronto({ ...NEGOCIO, documento: '1234567890' }, orcamento())).toBe(false);
    expect(pronto(NEGOCIO, orcamento({ cliente: { ...cliente('Maria'), documento: '123456789012' } }))).toBe(false);
    expect(pronto({ ...NEGOCIO, telefone: '123' }, orcamento())).toBe(false);
    expect(pronto(NEGOCIO, orcamento({ cliente: { ...cliente('Maria'), telefone: '123' } }))).toBe(false);
  });
});

describe('orcamento: o que falta, na ordem (S2 AC 2)', () => {
  const NEGOCIO_FALTA = 'o nome do seu negócio';
  const CLIENTE_FALTA = 'o nome do cliente';
  const ITEM_FALTA = 'um item com descrição e valor';
  const CORRIGIR = 'corrigir os campos marcados';

  it.each<[string, Negocio, Orcamento, string[]]>([
    ['só o negócio', { ...NEGOCIO, nome: '' }, orcamento(), [NEGOCIO_FALTA]],
    ['só o cliente', NEGOCIO, orcamento({ cliente: cliente('') }), [CLIENTE_FALTA]],
    ['só o item', NEGOCIO, orcamento({ itens: [ITEM_VAZIO] }), [ITEM_FALTA]],
    ['só os campos marcados', { ...NEGOCIO, email: 'x' }, orcamento(), [CORRIGIR]],
    ['negócio e item', { ...NEGOCIO, nome: '' }, orcamento({ itens: [ITEM_VAZIO] }), [NEGOCIO_FALTA, ITEM_FALTA]],
    [
      'os quatro',
      { ...NEGOCIO, nome: 'A', email: 'x' },
      orcamento({ cliente: cliente(' '), itens: [ITEM_VAZIO] }),
      [NEGOCIO_FALTA, CLIENTE_FALTA, ITEM_FALTA, CORRIGIR],
    ],
    ['item com valor e sem descrição', NEGOCIO, orcamento({ itens: [{ ...ITEM_COMPLETO, descricao: '' }] }), [ITEM_FALTA, CORRIGIR]],
  ])('[C49] %s', (_caso, negocio, o, falta) => {
    expect(oQueFalta(negocio, o)).toEqual(falta);
  });
});

describe('orcamento: o número e a data fora do domínio tiram o pronto (S1 AC 12, S2 AC 1)', () => {
  it.each<[string, Partial<Orcamento>]>([
    ['numero 0', { numero: 0 }],
    ['numero -1', { numero: -1 }],
    ['numero 1,5', { numero: 1.5 }],
    ['numero 1000000', { numero: 1_000_000 }],
    ['emissao vazia', { emissao: '' }],
    ['emissao 2026-02-30', { emissao: '2026-02-30' }],
    ['emissao 19/12/2026', { emissao: '19/12/2026' }],
  ])('[C120] com %s falta só corrigir os campos marcados', (_caso, parte) => {
    expect(oQueFalta(NEGOCIO, orcamento(parte))).toEqual(['corrigir os campos marcados']);
  });

  it.each([[1], [999_999]])('[C120] o numero %i fica pronto', (numero) => {
    expect(oQueFalta(NEGOCIO, orcamento({ numero }))).toEqual([]);
  });
});
