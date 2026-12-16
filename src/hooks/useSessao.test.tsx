import { act, render, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSessao } from './useSessao';
import { apagarSessao, expirarSessao, gravarSessao } from '../lib/sessao';

const SESSAO = { email: 'joana@exemplo.com', idToken: 'token-1', tenantId: 'conta-a' };

beforeEach(() => {
  localStorage.clear();
  apagarSessao();
});

describe('useSessao', () => {
  it('lê tools-auth ao montar e mantém a sessão', () => {
    localStorage.setItem('tools-auth', JSON.stringify(SESSAO));
    const primeira = renderHook(() => useSessao());
    expect(primeira.result.current.sessao).toEqual(SESSAO);
    expect(primeira.result.current.expirada).toBe(false);
    primeira.unmount();

    // recarregar a página: um hook novo lê a mesma sessão
    const depois = renderHook(() => useSessao());
    expect(depois.result.current.sessao).toEqual(SESSAO);
  });

  it('tools-auth quebrado ou incompleto vale como sem sessão', () => {
    for (const ruim of [
      '{não é json',
      'null',
      '"texto"',
      JSON.stringify({ idToken: 'token-1', tenantId: 'conta-a' }),
      JSON.stringify({ email: 'joana@exemplo.com', tenantId: 'conta-a' }),
      JSON.stringify({ email: '', idToken: 'token-1' }),
    ]) {
      localStorage.setItem('tools-auth', ruim);
      const { result, unmount } = renderHook(() => useSessao());
      expect(result.current.sessao, ruim).toBeNull();
      unmount();
    }
  });

  it('acompanha a sessão que entra, que sai e que expira', () => {
    const { result } = renderHook(() => useSessao());
    expect(result.current.sessao).toBeNull();

    act(() => gravarSessao(SESSAO));
    expect(result.current.sessao).toEqual(SESSAO);

    act(() => expirarSessao());
    expect(result.current.sessao).toBeNull();
    expect(result.current.expirada).toBe(true);

    act(() => gravarSessao(SESSAO));
    expect(result.current.expirada).toBe(false);
  });

  it('conhecida: falso no servidor e na pintura da hidratação, verdadeiro logo depois e num navegador só', () => {
    function Sonda() {
      const { sessao, conhecida } = useSessao();
      return <p>{`${conhecida ? 'conhecida' : 'desconhecida'}|${sessao?.email ?? 'sem sessão'}`}</p>;
    }
    localStorage.setItem('tools-auth', JSON.stringify(SESSAO));

    // o servidor (e a pintura da hidratação, que tem de ser igual a ele) não sabe da sessão
    const html = renderToString(<Sonda />);
    expect(html).toContain('desconhecida|sem sessão');

    // hidratada, a página passa a saber
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    render(<Sonda />, { container, hydrate: true });
    expect(container.textContent).toBe('conhecida|joana@exemplo.com');

    // só no navegador, já nasce sabendo, com ou sem sessão
    expect(renderHook(() => useSessao()).result.current.conhecida).toBe(true);
    localStorage.clear();
    const sem = renderHook(() => useSessao()).result.current;
    expect(sem.conhecida).toBe(true);
    expect(sem.sessao).toBeNull();
  });
});
