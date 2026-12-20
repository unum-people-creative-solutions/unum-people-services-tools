import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrir, CHAVE_ORCAMENTO, CHAVE_PRECOS, clicar, descricao, descricoes, digitar, fixarHoje, guardar, quantidade, valorUnitario } from '@/test/orcamento';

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
});

const PRECOS = '{"servico":{"nome":"Corte e escova","precoDesejado":85}}';
const linha = () => screen.queryByText(/^Usar o preço do Quanto cobrar:/);

describe('orcamento: o preço do "Quanto cobrar" (S3 AC 4 e 5)', () => {
  it('[C93] com o serviço e o preço guardados, o bloco 3 mostra a linha e o botão "Usar"', () => {
    guardar(CHAVE_PRECOS, PRECOS);
    abrir();
    expect(linha()).toHaveTextContent('Usar o preço do Quanto cobrar: Corte e escova, R$ 85,00');
    expect(screen.getByRole('button', { name: 'Usar' })).toBeInTheDocument();
  });

  it.each([
    ['ausente', null],
    ['quebrado', '{"servico":'],
    ['com precoDesejado 0', '{"servico":{"nome":"Corte","precoDesejado":0}}'],
    ['com nome vazio', '{"servico":{"nome":"","precoDesejado":85}}'],
    ['com nome só de espaços', '{"servico":{"nome":"   ","precoDesejado":85}}'],
    ['com nome que não é texto', '{"servico":{"nome":5,"precoDesejado":85}}'],
  ])('[C93] com pricing_data %s não há a linha', (_nome, texto) => {
    if (texto !== null) guardar(CHAVE_PRECOS, texto);
    abrir();
    expect(linha()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Usar' })).toBeNull();
  });

  it('[C94] "Usar" põe o item no lugar do primeiro item vazio, e a linha some', () => {
    guardar(CHAVE_PRECOS, PRECOS);
    abrir();
    clicar('Usar');
    expect(descricoes()).toHaveLength(1);
    expect(descricao(1).value).toBe('Corte e escova');
    expect(quantidade(1).value).toBe('1');
    expect(valorUnitario(1).value).toBe('85,00');
    expect(linha()).toBeNull();
  });

  it('[C94] com o primeiro item preenchido, "Usar" põe o item no fim da lista', () => {
    guardar(CHAVE_PRECOS, '{"servico":{"nome":"Barra","precoDesejado":19.99}}');
    abrir();
    digitar('Descrição', 'Conserto');
    clicar('Usar');
    expect(descricoes().map((d) => d.value)).toEqual(['Conserto', 'Barra']);
    expect(valorUnitario(2).value).toBe('19,99');
    expect(JSON.parse(window.localStorage.getItem(CHAVE_ORCAMENTO) as string).itens[1]).toEqual({
      descricao: 'Barra',
      quantidade: 1,
      valorCentavos: 1999,
    });
  });

  it('[C94] o nome é cortado em 200 caracteres', () => {
    guardar(CHAVE_PRECOS, JSON.stringify({ servico: { nome: 'x'.repeat(250), precoDesejado: 85 } }));
    abrir();
    clicar('Usar');
    expect(descricao(1).value).toBe('x'.repeat(200));
  });

  it('[C95] a página só lê pricing_data: o texto fica igual depois de "Usar", de mudar campos e de "Novo orçamento"', () => {
    guardar(CHAVE_PRECOS, PRECOS);
    abrir();
    clicar('Usar');
    digitar('Nome do cliente', 'Maria');
    clicar('Novo orçamento');
    expect(window.localStorage.getItem(CHAVE_PRECOS)).toBe(PRECOS);
  });
});
