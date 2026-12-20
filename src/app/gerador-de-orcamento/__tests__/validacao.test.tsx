import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abrir,
  campo,
  CHAVE_ORCAMENTO,
  descricao,
  digitar,
  digitarESair,
  escolher,
  fixarHoje,
  guardar,
  ORCAMENTO_DA_MARIA,
  quantidade,
  valorUnitario,
} from '@/test/orcamento';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const MENSAGEM_DO_DESCONTO = 'O desconto passa do subtotal.';
const MENSAGEM_DA_QUANTIDADE = 'Use uma quantidade de 0,01 a 99.999.';
const MENSAGEM_DO_VALOR = 'Use um valor até R$ 9.999.999,99.';
const MENSAGEM_DA_DESCRICAO = 'Escreva o que é este item.';
const MENSAGEM_DO_DOCUMENTO = 'CPF tem 11 números e CNPJ tem 14.';
const MENSAGEM_DO_EMAIL = 'Confira o e-mail.';

const comOrcamento = (parte: Record<string, unknown> = {}) => guardar(CHAVE_ORCAMENTO, { ...ORCAMENTO_DA_MARIA, desconto: { tipo: 'reais', valor: 0 }, ...parte });
const comErro = (rotulo: string) => campo(rotulo).getAttribute('aria-invalid') === 'true';
const erroNaTela = (mensagem: string) => screen.queryByText(mensagem) !== null;

describe('O desconto que passa do limite (S1 AC 11)', () => {
  beforeEach(() => comOrcamento());

  it.each([['389,91'], ['1000']])('[C21] em R$, %s sobre R$ 389,90 dá o erro e marca o campo', (valor) => {
    abrir();
    digitarESair('Desconto (opcional)', valor);
    expect(screen.getByText(MENSAGEM_DO_DESCONTO)).toBeInTheDocument();
    expect(comErro('Desconto (opcional)')).toBe(true);
  });

  it('[C21] em R$, 389,90 sobre R$ 389,90 é aceito', () => {
    abrir();
    digitarESair('Desconto (opcional)', '389,90');
    expect(erroNaTela(MENSAGEM_DO_DESCONTO)).toBe(false);
    expect(comErro('Desconto (opcional)')).toBe(false);
  });

  it('[C21] em %, 100,01 dá o erro e 100 é aceito', () => {
    abrir();
    escolher('%');
    digitarESair('Desconto (opcional)', '100,01');
    expect(screen.getByText(MENSAGEM_DO_DESCONTO)).toBeInTheDocument();
    expect(comErro('Desconto (opcional)')).toBe(true);

    digitarESair('Desconto (opcional)', '100');
    expect(erroNaTela(MENSAGEM_DO_DESCONTO)).toBe(false);
    expect(comErro('Desconto (opcional)')).toBe(false);
  });

  it('[C21] o erro só aparece depois que a pessoa sai do campo, e a partir daí acompanha a digitação', () => {
    abrir();
    digitar('Desconto (opcional)', '999');
    expect(erroNaTela(MENSAGEM_DO_DESCONTO)).toBe(false);
    fireEvent.blur(campo('Desconto (opcional)'));
    expect(erroNaTela(MENSAGEM_DO_DESCONTO)).toBe(true);
    digitar('Desconto (opcional)', '10');
    expect(erroNaTela(MENSAGEM_DO_DESCONTO)).toBe(false);
  });
});

describe('A quantidade fora do limite (S1 AC 11)', () => {
  beforeEach(() => comOrcamento());

  it.each([['0'], ['0,009'], ['100000'], ['']])('[C22] a quantidade %j dá o erro e marca o campo', (valor) => {
    abrir();
    fireEvent.change(quantidade(1), { target: { value: valor } });
    fireEvent.blur(quantidade(1));
    expect(screen.getByText(MENSAGEM_DA_QUANTIDADE)).toBeInTheDocument();
    expect(quantidade(1)).toHaveAttribute('aria-invalid', 'true');
  });

  it.each([['0,01'], ['2,5'], ['99999'], ['99.999']])('[C22] a quantidade %s é aceita', (valor) => {
    abrir();
    fireEvent.change(quantidade(1), { target: { value: valor } });
    fireEvent.blur(quantidade(1));
    expect(erroNaTela(MENSAGEM_DA_QUANTIDADE)).toBe(false);
    expect(quantidade(1)).not.toHaveAttribute('aria-invalid');
  });
});

describe('O valor unitário acima do limite (S1 AC 11)', () => {
  beforeEach(() => comOrcamento());

  it('[C23] R$ 10.000.000,00 dá o erro e marca o campo', () => {
    abrir();
    fireEvent.change(valorUnitario(1), { target: { value: '10000000' } });
    fireEvent.blur(valorUnitario(1));
    expect(screen.getByText(MENSAGEM_DO_VALOR)).toBeInTheDocument();
    expect(valorUnitario(1)).toHaveAttribute('aria-invalid', 'true');
  });

  it.each([['9999999,99'], ['0']])('[C23] R$ %s é aceito', (valor) => {
    abrir();
    fireEvent.change(valorUnitario(1), { target: { value: valor } });
    fireEvent.blur(valorUnitario(1));
    expect(erroNaTela(MENSAGEM_DO_VALOR)).toBe(false);
    expect(valorUnitario(1)).not.toHaveAttribute('aria-invalid');
  });
});

describe('O item com valor e sem descrição (S1 AC 11)', () => {
  it.each([[''], ['   ']])('[C24] valor maior que 0 com a descrição %j dá o erro e marca a descrição', (texto) => {
    abrir();
    fireEvent.change(descricao(1), { target: { value: texto } });
    fireEvent.change(valorUnitario(1), { target: { value: '50' } });
    fireEvent.blur(valorUnitario(1));
    expect(screen.getByText(MENSAGEM_DA_DESCRICAO)).toBeInTheDocument();
    expect(descricao(1)).toHaveAttribute('aria-invalid', 'true');
  });

  it('[C24] o item sem valor e sem descrição não dá erro, mesmo depois de a pessoa passar por ele', () => {
    abrir();
    fireEvent.blur(descricao(1));
    fireEvent.blur(valorUnitario(1));
    expect(erroNaTela(MENSAGEM_DA_DESCRICAO)).toBe(false);
    expect(descricao(1)).not.toHaveAttribute('aria-invalid');
  });

  it('[C24] escrever a descrição tira o erro', () => {
    abrir();
    fireEvent.change(valorUnitario(1), { target: { value: '50' } });
    fireEvent.blur(valorUnitario(1));
    expect(erroNaTela(MENSAGEM_DA_DESCRICAO)).toBe(true);
    fireEvent.change(descricao(1), { target: { value: 'Conserto' } });
    expect(erroNaTela(MENSAGEM_DA_DESCRICAO)).toBe(false);
  });
});

describe('CPF ou CNPJ com a conta errada (S1 AC 11)', () => {
  const dePessoa = [
    ['do negócio', 'CPF ou CNPJ (opcional)'],
    ['do cliente', 'CPF ou CNPJ do cliente (opcional)'],
  ] as const;

  it.each(dePessoa.flatMap(([quem, rotulo]) => ['1234567890', '123456789012', '1234567890123', '123456789012345'].map((d) => [quem, rotulo, d])))(
    '[C25] o CPF ou CNPJ %s com %s dígitos dá o erro',
    (_quem, rotulo, digitos) => {
      abrir();
      digitarESair(rotulo, digitos);
      expect(screen.getByText(MENSAGEM_DO_DOCUMENTO)).toBeInTheDocument();
      expect(comErro(rotulo)).toBe(true);
    },
  );

  it.each(dePessoa.flatMap(([quem, rotulo]) => ['12345678909', '123.456.789-09', '12345678000190', '12.345.678/0001-90', ''].map((d) => [quem, rotulo, d])))(
    '[C25] o CPF ou CNPJ %s %j é aceito',
    (_quem, rotulo, digitos) => {
      abrir();
      digitarESair(rotulo, digitos);
      expect(erroNaTela(MENSAGEM_DO_DOCUMENTO)).toBe(false);
      expect(comErro(rotulo)).toBe(false);
    },
  );
});

describe('WhatsApp recusado (S1 AC 11)', () => {
  const rotulos = ['WhatsApp (opcional)', 'WhatsApp do cliente (opcional)'];

  it.each(rotulos)('[C26] "%s" com 123 mostra a mensagem do motivoDoNumero', (rotulo) => {
    abrir();
    digitarESair(rotulo, '123');
    expect(screen.getByText('Falta número. Digite o DDD e o número. Exemplo: (11) 98765-4321')).toBeInTheDocument();
    expect(comErro(rotulo)).toBe(true);
  });

  it.each(rotulos)('[C26] "%s" vazio e com um número bom é aceito', (rotulo) => {
    abrir();
    digitarESair(rotulo, '');
    expect(comErro(rotulo)).toBe(false);
    digitarESair(rotulo, '(11) 98765-4321');
    expect(comErro(rotulo)).toBe(false);
    expect(screen.queryByText(/Falta número|Tem dígito a mais|Confira o DDD/)).not.toBeInTheDocument();
  });

  it('[C26] um número com dígito a mais mostra a mensagem dele', () => {
    abrir();
    digitarESair('WhatsApp (opcional)', '119876543210');
    expect(screen.getByText('Tem dígito a mais. Digite só o DDD e o número.')).toBeInTheDocument();
  });
});

describe('E-mail sem @ ou sem ponto (S1 AC 11)', () => {
  it.each([['ana@ateliedaana'], ['ana.ateliedaana.com.br'], ['ana.b@c']])('[C27] "%s" dá o erro', (valor) => {
    abrir();
    digitarESair('E-mail (opcional)', valor);
    expect(screen.getByText(MENSAGEM_DO_EMAIL)).toBeInTheDocument();
    expect(comErro('E-mail (opcional)')).toBe(true);
  });

  it.each([['ana@ateliedaana.com.br'], ['']])('[C27] %j é aceito', (valor) => {
    abrir();
    digitarESair('E-mail (opcional)', valor);
    expect(erroNaTela(MENSAGEM_DO_EMAIL)).toBe(false);
    expect(comErro('E-mail (opcional)')).toBe(false);
  });
});
