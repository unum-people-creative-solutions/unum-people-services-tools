import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrir, CHAVE_ORCAMENTO, descricao, digitar, fixarHoje, guardado } from '@/test/orcamento';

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

const FRASE = 'Cortina de linho sob medida, 2,80 m × 2,60 m';

describe('orcamento: a descrição do item mostra a frase inteira e não aceita quebra de linha (S1 AC 2 e AC 6)', () => {
  it('[C118] é um campo de várias linhas e guarda a frase da captura inteira', () => {
    abrir();
    digitar('Descrição', FRASE);
    expect(descricao(1)).toBeInstanceOf(HTMLTextAreaElement);
    expect(descricao(1)).toHaveValue(FRASE);
    expect(guardado(CHAVE_ORCAMENTO).itens[0].descricao).toBe(FRASE);
  });

  it('[C118] Enter não quebra a linha: o padrão do `keydown` é cancelado e o texto fica igual', () => {
    abrir();
    digitar('Descrição', 'Cortina');
    expect(fireEvent.keyDown(descricao(1), { key: 'Enter' })).toBe(false);
    expect(descricao(1)).toHaveValue('Cortina');
  });

  it('[C118] as outras teclas seguem livres', () => {
    abrir();
    digitar('Descrição', 'Cortina');
    expect(fireEvent.keyDown(descricao(1), { key: 'a' })).toBe(true);
    expect(fireEvent.keyDown(descricao(1), { key: 'Backspace' })).toBe(true);
  });

  it.each([
    ['linha 1\nlinha 2', 'linha 1 linha 2'],
    ['linha 1\r\nlinha 2', 'linha 1 linha 2'],
    ['a\n\n\nb', 'a b'],
    ['\nCortina', ' Cortina'],
  ])('[C118] o texto com quebra de linha, colado, %j, fica %j', (colado, esperado) => {
    abrir();
    digitar('Descrição', colado);
    expect(descricao(1)).toHaveValue(esperado);
    expect(guardado(CHAVE_ORCAMENTO).itens[0].descricao).toBe(esperado);
    expect(guardado(CHAVE_ORCAMENTO).itens[0].descricao).not.toMatch(/[\r\n]/);
  });
});
