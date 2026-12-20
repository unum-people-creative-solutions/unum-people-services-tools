import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrir, descricao, digitar, fixarHoje, valorUnitario } from '@/test/orcamento';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

// Conta quantas vezes o módulo `pdf-lib` é carregado: a fábrica do mock roda quando alguém o importa.
const carregado = vi.hoisted(() => ({ vezes: 0 }));
vi.mock('pdf-lib', async (original) => {
  carregado.vezes++;
  return await original<typeof import('pdf-lib')>();
});

const area = () => screen.getByRole('region', { name: 'Seu orçamento' });
const baixar = () => within(area()).getByRole('button', { name: /Baixar PDF|Preparando o PDF…/ });
const esperar = (ms: number) => act(() => new Promise((resolver) => setTimeout(resolver, ms)));

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('orcamento: o pdf-lib é carregado só na hora de desenhar (door 3)', () => {
  it('[C53] a página vazia, o quase pronto e o pronto antes dos 600 ms não carregam; o primeiro desenho carrega uma vez só', async () => {
    abrir();
    await esperar(700);
    expect(carregado.vezes).toBe(0);

    // Um passo antes do pronto: falta só o valor do item.
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome do cliente', 'Maria');
    fireEvent.change(descricao(1), { target: { value: 'Conserto' } });
    await esperar(700);
    expect(carregado.vezes).toBe(0);

    fireEvent.change(valorUnitario(1), { target: { value: '150' } });
    await esperar(400);
    expect(carregado.vezes).toBe(0);

    await waitFor(() => expect(baixar()).toHaveTextContent('Baixar PDF'), { timeout: 10_000 });
    expect(baixar()).toBeEnabled();
    expect(carregado.vezes).toBe(1);

    // O segundo desenho usa o módulo já carregado.
    digitar('Nome do cliente', 'Maria Souza');
    expect(baixar()).toHaveTextContent('Preparando o PDF…');
    await waitFor(() => expect(baixar()).toHaveTextContent('Baixar PDF'), { timeout: 10_000 });
    expect(carregado.vezes).toBe(1);
  }, 20_000);
});
