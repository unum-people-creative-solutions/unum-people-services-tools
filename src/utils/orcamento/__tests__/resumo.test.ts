import { describe, expect, it } from 'vitest';
import { linkDoResumo, primeiroNome } from '@/utils/documentos/documento';
import { NEGOCIO_PADRAO } from '@/utils/documentos/negocio';
import { orcamentoPadrao, type Orcamento } from '@/utils/orcamento/armazenamento';
import { nomeDoArquivoDoOrcamento, resumoDoOrcamento } from '@/utils/orcamento/documento';

const MARIA: Orcamento = {
  ...orcamentoPadrao('2026-12-19'),
  numero: 12,
  validadeDias: 15,
  cliente: { nome: 'Maria José Souza', telefone: '11912345678', documento: '', endereco: '' },
  itens: [
    { descricao: 'Cortina de linho sob medida, 2,80 m × 2,60 m', quantidade: 2, valorCentavos: 15000 },
    { descricao: 'Instalação do trilho', quantidade: 1, valorCentavos: 8990 },
  ],
  desconto: { tipo: 'percentual', valor: 10 },
};
const ANA = { ...NEGOCIO_PADRAO, nome: 'Ateliê da Ana' };

describe('orcamento: o nome do arquivo (S2 AC 6)', () => {
  it.each([
    [12, 'Maria José Souza', 'orcamento-12-maria-jose-souza.pdf'],
    [3, 'Ótica & Cia.', 'orcamento-3-otica-cia.pdf'],
    [8, 'João da Conceição Çavaré', 'orcamento-8-joao-da-conceicao-cavare.pdf'],
    [5, '  --Zé  /  Ninguém--  ', 'orcamento-5-ze-ninguem.pdf'],
  ])('[C69] %i e "%s" dão %s', (numero, cliente, nome) => {
    expect(nomeDoArquivoDoOrcamento(numero, cliente)).toBe(nome);
  });

  it('[C69] 7 e um nome de 60 letras dão um cliente de 40 caracteres', () => {
    const nome = nomeDoArquivoDoOrcamento(7, 'a'.repeat(30) + ' ' + 'b'.repeat(30));
    const doCliente = /^orcamento-7-(.+)\.pdf$/.exec(nome)?.[1] ?? '';
    expect(doCliente).toHaveLength(40);
    expect(doCliente).toBe('a'.repeat(30) + '-' + 'b'.repeat(9));
  });

  it('[C69] o corte nos 40 não deixa "-" na ponta', () => {
    const nome = nomeDoArquivoDoOrcamento(7, 'a'.repeat(39) + ' bbb');
    expect(nome).toBe(`orcamento-7-${'a'.repeat(39)}.pdf`);
  });
});

describe('orcamento: o resumo do WhatsApp (S2 AC 9)', () => {
  it('[C78] tem exatamente as 4 linhas do exemplo', () => {
    expect(resumoDoOrcamento(ANA, MARIA)).toBe(
      'Olá, Maria! Segue o orçamento nº 12 de Ateliê da Ana.\nTotal: R$ 350,91\nVálido até 03/01/2027.\nPara aprovar, é só responder esta mensagem.',
    );
  });

  it('[C78] o total e a validade acompanham o orçamento: R$ 10,00 de desconto e 30 dias', () => {
    const texto = resumoDoOrcamento(ANA, { ...MARIA, desconto: { tipo: 'reais', valor: 1000 }, validadeDias: 30 });
    expect(texto.split('\n')).toEqual([
      'Olá, Maria! Segue o orçamento nº 12 de Ateliê da Ana.',
      'Total: R$ 379,90',
      'Válido até 18/01/2027.',
      'Para aprovar, é só responder esta mensagem.',
    ]);
  });

  it.each([
    ['Maria José Souza', 'Maria'],
    ['  joão  ', 'joão'],
    ['Cláudia', 'Cláudia'],
  ])('[C79] o primeiro nome de "%s" é "%s"', (nome, primeiro) => {
    expect(primeiroNome(nome)).toBe(primeiro);
  });

  it('[C77] com o WhatsApp do cliente, o link é https://wa.me/55{número}?text=<mensagem codificada>', () => {
    const mensagem = resumoDoOrcamento(ANA, MARIA);
    expect(linkDoResumo('11912345678', mensagem)).toBe(`https://wa.me/5511912345678?text=${encodeURIComponent(mensagem)}`);
  });

  it('[C77] sem o WhatsApp do cliente, o link é https://wa.me/?text=<mensagem codificada>', () => {
    const mensagem = resumoDoOrcamento(ANA, MARIA);
    expect(linkDoResumo('', mensagem)).toBe(`https://wa.me/?text=${encodeURIComponent(mensagem)}`);
  });
});
