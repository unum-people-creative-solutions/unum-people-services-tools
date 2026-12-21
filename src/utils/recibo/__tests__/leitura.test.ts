import { describe, expect, it } from 'vitest';
import { lerReciboDoTexto, reciboPadrao } from '../armazenamento';

const HOJE = '2026-12-19';
const PADRAO = reciboPadrao(HOJE);
const ler = (guardado: unknown) => lerReciboDoTexto(typeof guardado === 'string' ? guardado : JSON.stringify(guardado), HOJE);
const x = (n: number) => 'x'.repeat(n);

describe('recibo: a leitura tolerante do que está guardado (S1 AC 10)', () => {
  it('[C40] o recibo da primeira visita: nº 1, próximo 2, hoje, vazio e Pix', () => {
    expect(lerReciboDoTexto(null, HOJE)).toEqual({
      numero: 1,
      proximoNumero: 2,
      data: HOJE,
      pagador: { nome: '', telefone: '', documento: '', endereco: '' },
      valorCentavos: 0,
      referente: '',
      forma: 'pix',
      cidade: '',
      observacoes: '',
      assinante: '',
    });
  });

  it.each([
    ['valorCentavos que não é número e forma "pix"', { valorCentavos: 'x', forma: 'pix' }, { valorCentavos: 0, forma: 'pix' }],
    ['forma "cheque" e numero -3', { forma: 'cheque', numero: -3 }, { forma: 'pix', numero: 1, proximoNumero: 2 }],
    ['forma que não é texto', { forma: 5 }, { forma: 'pix' }],
    ['valorCentavos 1.5', { valorCentavos: 1.5 }, { valorCentavos: 0 }],
    ['valorCentavos negativo', { valorCentavos: -100 }, { valorCentavos: 0 }],
    ['valorCentavos acima de 999999999', { valorCentavos: 1_000_000_000 }, { valorCentavos: 0 }],
    ['valorCentavos 999999999 serve', { valorCentavos: 999_999_999 }, { valorCentavos: 999_999_999 }],
    ['numero 0', { numero: 0 }, { numero: 1, proximoNumero: 2 }],
    ['numero 1000000', { numero: 1_000_000 }, { numero: 1, proximoNumero: 2 }],
    ['numero com casas', { numero: 7.5 }, { numero: 1, proximoNumero: 2 }],
    ['numero que é texto', { numero: '7' }, { numero: 1, proximoNumero: 2 }],
    ['numero 7 sem proximoNumero', { numero: 7 }, { numero: 7, proximoNumero: 8 }],
    ['proximoNumero abaixo de numero + 1', { numero: 7, proximoNumero: 5 }, { numero: 7, proximoNumero: 8 }],
    ['proximoNumero igual ao numero', { numero: 7, proximoNumero: 7 }, { numero: 7, proximoNumero: 8 }],
    ['proximoNumero que não é número', { numero: 7, proximoNumero: 'oito' }, { numero: 7, proximoNumero: 8 }],
    ['proximoNumero maior que numero + 1 serve', { numero: 7, proximoNumero: 40 }, { numero: 7, proximoNumero: 40 }],
    ['data que não é data', { data: 'ontem' }, { data: HOJE }],
    ['data que não existe no calendário', { data: '2026-02-30' }, { data: HOJE }],
    ['data que não é texto', { data: 20261219 }, { data: HOJE }],
    ['data 2026-12-01 serve', { data: '2026-12-01' }, { data: '2026-12-01' }],
    ['referente de 250 caracteres', { referente: x(250) }, { referente: x(200) }],
    ['observacoes de 400 caracteres', { observacoes: x(400) }, { observacoes: x(300) }],
    ['cidade de 80 caracteres', { cidade: x(80) }, { cidade: x(60) }],
    ['assinante que não é texto', { assinante: 42 }, { assinante: '' }],
    ['assinante de 100 caracteres', { assinante: x(100) }, { assinante: x(80) }],
    ['referente que não é texto', { referente: ['a'] }, { referente: '' }],
  ])('[C40] %s', (_caso, guardado, esperado) => {
    expect(ler(guardado)).toEqual({ ...PADRAO, ...esperado });
  });

  it.each([
    ['JSON quebrado', '{'],
    ['texto que não é JSON', 'olá'],
    ['null', 'null'],
    ['5', '5'],
    ['uma lista', '[]'],
    ['texto vazio', ''],
  ])('[C40] %s abre a página vazia', (_caso, texto) => {
    expect(lerReciboDoTexto(texto, HOJE)).toEqual(PADRAO);
  });

  it.each([
    ['pagador que não é objeto', { pagador: 'Maria' }],
    ['pagador nulo', { pagador: null }],
    ['pagador lista', { pagador: [] }],
  ])('[C40] %s abre sem quem pagou', (_caso, guardado) => {
    expect(ler(guardado).pagador).toEqual(PADRAO.pagador);
  });

  it('[C40] pagador.nome que não é texto abre vazio e o resto de quem pagou fica', () => {
    expect(ler({ pagador: { nome: 5, telefone: '11912345678' } }).pagador).toEqual({
      nome: '',
      telefone: '11912345678',
      documento: '',
      endereco: '',
    });
  });

  it('[C40] documento e telefone com letras abrem só com os dígitos', () => {
    expect(ler({ pagador: { documento: '123.abc.456-78', telefone: '(11) 9x1234-5678' } }).pagador).toMatchObject({
      documento: '12345678',
      telefone: '11912345678',
    });
  });

  it('[C40] um recibo inteiro e certo volta igual', () => {
    const inteiro = {
      numero: 7,
      proximoNumero: 8,
      data: '2026-12-19',
      pagador: { nome: 'Maria José Souza', telefone: '11912345678', documento: '12345678909', endereco: 'Rua A, 1' },
      valorCentavos: 35091,
      referente: 'Cortina',
      forma: 'boleto',
      cidade: 'São Paulo - SP',
      observacoes: 'Pago na entrega',
      assinante: 'Ana Paula Ribeiro',
    };
    expect(ler(inteiro)).toEqual(inteiro);
  });
});
