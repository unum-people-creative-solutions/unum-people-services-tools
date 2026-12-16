import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Turnstile } from '../Turnstile';
import CriarContaPage from '@/app/criar-conta/page';

vi.mock('next/image', () => ({ default: () => null }));
vi.mock('@/lib/login', () => ({ iniciarLogin: vi.fn(), sair: vi.fn(), guardarOrigem: vi.fn() }));

let acoes: string[];

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'chave-do-site');
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.exemplo.test');
  acoes = [];
  Object.defineProperty(window, 'turnstile', {
    configurable: true,
    value: {
      render: vi.fn((_: HTMLElement, opcoes: { action: string }) => {
        acoes.push(opcoes.action);
        return `widget-${acoes.length}`;
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, 'turnstile');
});

describe('Turnstile: a action do widget', () => {
  it('C10: desenha o widget com a action recebida', () => {
    render(<Turnstile acao="tools-recorte" aoMudar={() => {}} aoFalhar={() => {}} />);
    expect(acoes).toEqual(['tools-recorte']);
  });

  it('C10: sem a action, mantém lp-checkout', () => {
    render(<Turnstile aoMudar={() => {}} aoFalhar={() => {}} />);
    expect(acoes).toEqual(['lp-checkout']);
  });

  it('C10: o widget de /criar-conta continua com lp-checkout', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ plans: [{}] }) })),
    );
    render(await CriarContaPage());
    expect(acoes).toEqual(['lp-checkout']);
  });
});
