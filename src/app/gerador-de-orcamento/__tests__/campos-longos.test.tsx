import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrir, campo, CHAVE_NEGOCIO, CHAVE_ORCAMENTO, digitar, fixarHoje, guardado } from '@/test/orcamento';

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

type Guardado = Record<string, string> & { cliente: Record<string, string> };

const FRASE = 'Rua das Flores, 120 - Vila Mariana, São Paulo - SP, perto da praça';

// Os campos de texto livre que passam do que cabe numa linha do celular: o rótulo, o limite de caracteres
// e onde a frase fica guardada.
const CAMPOS = [
  ['Nome do negócio', 80, CHAVE_NEGOCIO, (d: Guardado) => d.nome],
  ['E-mail (opcional)', 120, CHAVE_NEGOCIO, (d: Guardado) => d.email],
  ['Endereço (opcional)', 150, CHAVE_NEGOCIO, (d: Guardado) => d.endereco],
  ['Chave Pix (opcional)', 77, CHAVE_NEGOCIO, (d: Guardado) => d.pix],
  ['Nome do cliente', 80, CHAVE_ORCAMENTO, (d: Guardado) => d.cliente.nome],
  ['Endereço do cliente (opcional)', 150, CHAVE_ORCAMENTO, (d: Guardado) => d.cliente.endereco],
  ['Condições de pagamento (opcional)', 300, CHAVE_ORCAMENTO, (d: Guardado) => d.condicoes],
  ['Prazo de entrega (opcional)', 200, CHAVE_ORCAMENTO, (d: Guardado) => d.prazo],
] as const;

describe('orcamento: os campos de texto livre mostram a frase inteira e não aceitam quebra de linha (S1 AC 2 e AC 6)', () => {
  it.each(CAMPOS)('[C119] "%s" é um campo de várias linhas, guarda a frase inteira e mantém o limite %i', (rotulo, limite, chave, ler) => {
    abrir();
    digitar(rotulo, FRASE);
    expect(campo(rotulo)).toBeInstanceOf(HTMLTextAreaElement);
    expect(campo(rotulo)).toHaveValue(FRASE);
    expect(campo(rotulo)).toHaveAttribute('maxlength', String(limite));
    expect(ler(guardado(chave))).toBe(FRASE);
  });

  it.each(CAMPOS)('[C119] "%s": Enter não quebra a linha e as outras teclas seguem livres', (rotulo) => {
    abrir();
    digitar(rotulo, 'Cortina');
    expect(fireEvent.keyDown(campo(rotulo), { key: 'Enter' })).toBe(false);
    expect(campo(rotulo)).toHaveValue('Cortina');
    expect(fireEvent.keyDown(campo(rotulo), { key: 'a' })).toBe(true);
    expect(fireEvent.keyDown(campo(rotulo), { key: 'Backspace' })).toBe(true);
  });

  it.each(CAMPOS)('[C119] "%s": o texto com quebra de linha, colado, vira espaço e o guardado não tem \\r nem \\n', (rotulo, _limite, chave, ler) => {
    abrir();
    digitar(rotulo, 'linha 1\r\nlinha 2\n\n\nlinha 3');
    expect(campo(rotulo)).toHaveValue('linha 1 linha 2 linha 3');
    expect(ler(guardado(chave))).toBe('linha 1 linha 2 linha 3');
    expect(ler(guardado(chave))).not.toMatch(/[\r\n]/);
  });

  it('[C119] o campo de e-mail segue pedindo o teclado de e-mail', () => {
    abrir();
    expect(campo('E-mail (opcional)')).toHaveAttribute('inputmode', 'email');
  });
});
