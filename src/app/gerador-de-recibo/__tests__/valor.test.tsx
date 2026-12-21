import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { campo, digitar, digitarESair, fixarHoje, guardado } from '@/test/orcamento';
import { abrir, CHAVE_RECIBO, porExtenso } from '@/test/recibo';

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
  vi.restoreAllMocks();
});

describe('recibo: o valor recebido em reais, guardado em centavos (S1 AC 4)', () => {
  it('[C11] digitar R$ 350,91 deixa o campo em "R$ 350,91" e grava 35091', () => {
    abrir();
    digitar('Valor recebido', 'R$ 350,91');
    expect(campo('Valor recebido').value).toBe('R$ 350,91');
    expect(guardado(CHAVE_RECIBO).valorCentavos).toBe(35091);
  });

  it('[C11] digitar "350,91" e sair do campo mostra "R$ 350,91" e grava 35091', () => {
    abrir();
    digitarESair('Valor recebido', '350,91');
    expect(campo('Valor recebido').value).toBe('R$ 350,91');
    expect(guardado(CHAVE_RECIBO).valorCentavos).toBe(35091);
  });

  it.each([
    ['0,01', 1],
    ['R$ 0,01', 1],
    ['9.999.999,99', 999999999],
    ['R$ 9.999.999,99', 999999999],
    ['1.234,5', 123450],
    ['40', 4000],
    // Em ponto flutuante 0,29 × 100 dá 28,999...: o centavo não pode se perder.
    ['0,29', 29],
    ['1,15', 115],
    ['4,35', 435],
  ])('[C11] "%s" grava %i centavos', (texto, centavos) => {
    abrir();
    digitarESair('Valor recebido', texto);
    expect(guardado(CHAVE_RECIBO).valorCentavos).toBe(centavos);
    expect(Number.isInteger(guardado(CHAVE_RECIBO).valorCentavos)).toBe(true);
  });

  it('[C12] a linha "Por extenso:" acompanha o campo a cada tecla e termina no extenso de R$ 350,91', () => {
    abrir();
    // Depois de cada tecla: o texto do campo e o extenso do valor que ele mostra.
    const passos: [string, string][] = [
      ['3', 'três reais'],
      ['35', 'trinta e cinco reais'],
      ['350', 'trezentos e cinquenta reais'],
      ['350,', 'trezentos e cinquenta reais'],
      ['350,9', 'trezentos e cinquenta reais e noventa centavos'],
      ['350,91', 'trezentos e cinquenta reais e noventa e um centavos'],
    ];
    for (const [texto, extenso] of passos) {
      digitar('Valor recebido', texto);
      expect(campo('Valor recebido').value).toBe(texto);
      expect(porExtenso()).toBe(`Por extenso: ${extenso}`);
    }
    expect(porExtenso()).toBe('Por extenso: trezentos e cinquenta reais e noventa e um centavos');
  });

  it('[C12] a linha some com o valor vazio e com R$ 0,00 e volta quando há valor', () => {
    abrir();
    digitar('Valor recebido', '10');
    expect(porExtenso()).toBe('Por extenso: dez reais');
    digitar('Valor recebido', '');
    expect(porExtenso()).toBeNull();
    digitar('Valor recebido', 'R$ 0,00');
    expect(porExtenso()).toBeNull();
    digitar('Valor recebido', '0');
    expect(porExtenso()).toBeNull();
    digitar('Valor recebido', '0,01');
    expect(porExtenso()).toBe('Por extenso: um centavo');
  });

  it('[C12] com o valor guardado a linha já aparece ao abrir a página', () => {
    window.localStorage.setItem(CHAVE_RECIBO, JSON.stringify({ valorCentavos: 35091 }));
    abrir();
    expect(campo('Valor recebido').value).toBe('R$ 350,91');
    expect(porExtenso()).toBe('Por extenso: trezentos e cinquenta reais e noventa e um centavos');
  });
});

describe('recibo: o valor acima do limite (S1 AC 6)', () => {
  const MENSAGEM = 'Use um valor até R$ 9.999.999,99.';

  it('[C21] R$ 10.000.000,00 mostra a mensagem ao sair do campo, com o campo marcado', () => {
    abrir();
    digitar('Valor recebido', '10.000.000,00');
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument();
    fireEvent.blur(campo('Valor recebido'));
    expect(screen.getByText(MENSAGEM)).toBeInTheDocument();
    expect(campo('Valor recebido')).toHaveAttribute('aria-invalid', 'true');
  });

  it('[C21] R$ 9.999.999,99 não mostra a mensagem', () => {
    abrir();
    digitarESair('Valor recebido', '9.999.999,99');
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument();
    expect(campo('Valor recebido')).not.toHaveAttribute('aria-invalid');
  });

  it('[C21] a mensagem some quando o valor volta ao limite', () => {
    abrir();
    digitarESair('Valor recebido', '10.000.000,00');
    expect(screen.getByText(MENSAGEM)).toBeInTheDocument();
    digitar('Valor recebido', '9.999.999,99');
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument();
  });
});
