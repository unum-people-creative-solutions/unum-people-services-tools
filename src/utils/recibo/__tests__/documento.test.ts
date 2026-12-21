import { describe, expect, it } from 'vitest';
import { NEGOCIO_PADRAO, type Negocio } from '@/utils/documentos/negocio';
import { reciboPadrao, type Recibo } from '@/utils/recibo/armazenamento';
import { primeiroNome } from '@/utils/documentos/documento';
import { nomeDoArquivoDoRecibo, oQueFalta, resumoDoRecibo } from '@/utils/recibo/documento';
import { dataPorExtenso } from '@/utils/recibo/extenso';

const ANA: Negocio = {
  nome: 'Ateliê da Ana',
  documento: '12345678000190',
  telefone: '11987654321',
  email: 'ana@ateliedaana.com.br',
  endereco: 'Rua das Flores, 120 - Vila Mariana, São Paulo - SP',
  pix: 'ana@ateliedaana.com.br',
  logo: null,
};
const MARIA: Recibo = {
  ...reciboPadrao('2026-12-19'),
  numero: 7,
  proximoNumero: 8,
  pagador: { nome: 'Maria José Souza', telefone: '11912345678', documento: '12345678909', endereco: '' },
  valorCentavos: 35091,
  referente: 'Cortina de linho sob medida, 2,80 m × 2,60 m; Instalação do trilho (orçamento nº 12)',
  cidade: 'São Paulo - SP',
  assinante: 'Ana Paula Ribeiro',
};

const FALTA_NEGOCIO = 'o nome do seu negócio';
const FALTA_PAGADOR = 'o nome de quem pagou';
const FALTA_VALOR = 'o valor recebido';
const FALTA_REFERENTE = 'a que se refere o pagamento';
const CORRIGIR = 'corrigir os campos marcados';

describe('recibo: quando o recibo está pronto (S2 AC 1)', () => {
  it('[C48] o recibo do exemplo está pronto: nada falta', () => {
    expect(oQueFalta(ANA, MARIA)).toEqual([]);
  });

  it.each<[string, Partial<Negocio>, Partial<Recibo>, string[]]>([
    ['nome do negócio de 1 caractere', { nome: 'A' }, {}, [FALTA_NEGOCIO]],
    ['nome do negócio vazio', { nome: '' }, {}, [FALTA_NEGOCIO]],
    ['nome do negócio só de espaços', { nome: '     ' }, {}, [FALTA_NEGOCIO]],
    ['nome de quem pagou vazio', {}, { pagador: { ...MARIA.pagador, nome: '' } }, [FALTA_PAGADOR]],
    ['nome de quem pagou só de espaços', {}, { pagador: { ...MARIA.pagador, nome: '   ' } }, [FALTA_PAGADOR]],
    ['valor vazio (0 centavos)', {}, { valorCentavos: 0 }, [FALTA_VALOR]],
    ['valor R$ 10.000.000,00', {}, { valorCentavos: 1_000_000_000 }, [CORRIGIR]],
    ['"Referente a" vazio', {}, { referente: '' }, [FALTA_REFERENTE]],
    ['"Referente a" só de espaços', {}, { referente: '   ' }, [FALTA_REFERENTE]],
    ['e-mail inválido com o resto completo', { email: 'ana@' }, {}, [CORRIGIR]],
    ['CPF de quem pagou com 10 dígitos com o resto completo', {}, { pagador: { ...MARIA.pagador, documento: '1234567890' } }, [CORRIGIR]],
  ])('[C48] não fica pronto com %s', (_caso, negocio, recibo, falta) => {
    expect(oQueFalta({ ...ANA, ...negocio }, { ...MARIA, ...recibo })).toEqual(falta);
  });

  it.each<[string, Partial<Negocio>, Partial<Recibo>]>([
    ['nome do negócio de 2 caracteres', { nome: 'AB' }, {}],
    ['valor R$ 0,01', {}, { valorCentavos: 1 }],
    ['valor R$ 9.999.999,99', {}, { valorCentavos: 999_999_999 }],
  ])('[C48] fica pronto no limite: %s', (_caso, negocio, recibo) => {
    expect(oQueFalta({ ...ANA, ...negocio }, { ...MARIA, ...recibo })).toEqual([]);
  });

  it('[C50] tudo faltando dá os cinco, nesta ordem', () => {
    const vazio = { ...reciboPadrao('2026-12-19'), numero: 0 };
    expect(oQueFalta({ ...NEGOCIO_PADRAO, email: 'x' }, vazio)).toEqual([
      FALTA_NEGOCIO,
      FALTA_PAGADOR,
      FALTA_VALOR,
      FALTA_REFERENTE,
      CORRIGIR,
    ]);
  });

  it.each<[string, Partial<Recibo>]>([
    ['número 0', { numero: 0 }],
    ['número 1000000', { numero: 1_000_000 }],
    ['data vazia', { data: '' }],
  ])('[C49] %s tira o pronto: "corrigir os campos marcados"', (_caso, recibo) => {
    expect(oQueFalta(ANA, { ...MARIA, ...recibo })).toEqual([CORRIGIR]);
  });
});

describe('recibo: a data por extenso (S2 AC 5)', () => {
  it.each([
    ['2026-12-19', '19 de dezembro de 2026'],
    ['2027-01-01', '1º de janeiro de 2027'],
    ['2026-01-15', '15 de janeiro de 2026'],
    ['2026-02-15', '15 de fevereiro de 2026'],
    ['2026-03-15', '15 de março de 2026'],
    ['2026-04-15', '15 de abril de 2026'],
    ['2026-05-15', '15 de maio de 2026'],
    ['2026-06-15', '15 de junho de 2026'],
    ['2026-07-15', '15 de julho de 2026'],
    ['2026-08-15', '15 de agosto de 2026'],
    ['2026-09-15', '15 de setembro de 2026'],
    ['2026-10-15', '15 de outubro de 2026'],
    ['2026-11-15', '15 de novembro de 2026'],
    ['2026-12-15', '15 de dezembro de 2026'],
    ['2026-03-02', '2 de março de 2026'],
    ['2026-12-31', '31 de dezembro de 2026'],
  ])('[C65] %s dá "%s"', (iso, texto) => {
    expect(dataPorExtenso(iso)).toBe(texto);
  });

  it('[C65] o "1º" é só do primeiro dia: o dia 10, o 11 e o 21 saem sem ele', () => {
    expect(dataPorExtenso('2026-05-10')).toBe('10 de maio de 2026');
    expect(dataPorExtenso('2026-05-11')).toBe('11 de maio de 2026');
    expect(dataPorExtenso('2026-05-21')).toBe('21 de maio de 2026');
  });

  it('[C65] o que não é data dá vazio', () => {
    expect(dataPorExtenso('')).toBe('');
    expect(dataPorExtenso('2026-02-30')).toBe('');
  });
});

describe('recibo: o nome do arquivo (S2 AC 7)', () => {
  it.each([
    [7, 'Maria José Souza', 'recibo-7-maria-jose-souza.pdf'],
    [3, 'Ótica & Cia.', 'recibo-3-otica-cia.pdf'],
    [8, 'João da Conceição Çavaré', 'recibo-8-joao-da-conceicao-cavare.pdf'],
  ])('[C72] %i e "%s" dão %s', (numero, nome, arquivo) => {
    expect(nomeDoArquivoDoRecibo(numero, nome)).toBe(arquivo);
  });

  it('[C72] 9 e um nome de 60 letras dão um nome de 40 caracteres', () => {
    const nome = nomeDoArquivoDoRecibo(9, 'a'.repeat(60));
    expect(nome).toBe(`recibo-9-${'a'.repeat(40)}.pdf`);
    expect(nome.replace(/^recibo-9-/, '').replace(/\.pdf$/, '')).toHaveLength(40);
  });

  it('[C72] o corte em 40 não deixa "-" na ponta', () => {
    expect(nomeDoArquivoDoRecibo(9, `${'a'.repeat(39)} bbb`)).toBe(`recibo-9-${'a'.repeat(39)}.pdf`);
  });
});

describe('recibo: o resumo do WhatsApp (S2 AC 9)', () => {
  it('[C79] o exemplo do plano dá as 3 linhas exatas', () => {
    expect(resumoDoRecibo(ANA, MARIA)).toBe(
      'Olá, Maria! Segue o recibo nº 7 de Ateliê da Ana.\nValor recebido: R$ 350,91 em 19/12/2026.\nObrigado pela preferência!',
    );
  });

  it('[C79] o valor, o número e a data acompanham o recibo', () => {
    const resumo = resumoDoRecibo({ ...ANA, nome: '  Oficina do Zé  ' }, { ...MARIA, numero: 40, valorCentavos: 1, data: '2027-01-01' });
    expect(resumo.split('\n')).toEqual([
      'Olá, Maria! Segue o recibo nº 40 de Oficina do Zé.',
      'Valor recebido: R$ 0,01 em 01/01/2027.',
      'Obrigado pela preferência!',
    ]);
  });

  it.each([
    ['Maria José Souza', 'Maria'],
    ['  joão  ', 'joão'],
    ['Cláudia', 'Cláudia'],
  ])('[C80] "%s" dá o primeiro nome "%s"', (nome, primeiro) => {
    expect(primeiroNome(nome)).toBe(primeiro);
    expect(resumoDoRecibo(ANA, { ...MARIA, pagador: { ...MARIA.pagador, nome } })).toMatch(new RegExp(`^Olá, ${primeiro}! `));
  });
});
