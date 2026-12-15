import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EntrarPage from '../page';
import { iniciarLogin } from '@/lib/login';

vi.mock('next/image', () => ({
  default: () => null,
}));
vi.mock('@/lib/login', () => ({ iniciarLogin: vi.fn(), sair: vi.fn(), guardarOrigem: vi.fn() }));

const principal = () => within(screen.getByRole('main'));

beforeEach(() => {
  vi.mocked(iniciarLogin).mockClear();
  localStorage.clear();
});

describe('página /entrar', () => {
  it('mostra o título, o botão Entrar e o link Criar conta grátis', () => {
    render(<EntrarPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Entre com a sua conta da Unum People' })).toBeInTheDocument();
    expect(principal().getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(principal().getByRole('link', { name: 'Criar conta grátis' })).toHaveAttribute('href', '/criar-conta');
  });

  it('o botão Entrar inicia o login', () => {
    render(<EntrarPage />);
    fireEvent.click(principal().getByRole('button', { name: 'Entrar' }));
    expect(iniciarLogin).toHaveBeenCalledTimes(1);
  });
});
