import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Header } from '../Header';
import EntrarPage from '@/app/entrar/page';
import { chamarApi } from '@/lib/api';
import { irPara } from '@/lib/navegar';
import { apagarSessao } from '@/lib/sessao';

vi.mock('@/lib/navegar', () => ({ irPara: vi.fn() }));

const SESSAO = { email: 'joana@exemplo.com', idToken: 'token-1', tenantId: 'conta-a' };

const banner = () => within(screen.getByRole('banner'));

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.exemplo.test');
  vi.stubEnv('NEXT_PUBLIC_COGNITO_HOSTED_UI_DOMAIN', 'https://auth.exemplo.test');
  vi.stubEnv('NEXT_PUBLIC_COGNITO_TOOLS_CLIENT_ID', 'cliente-do-tools');
  vi.mocked(irPara).mockClear();
  sessionStorage.clear();
  localStorage.clear();
  apagarSessao();
  window.history.pushState({}, '', '/');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function entrarComSessao() {
  localStorage.setItem('tools-auth', JSON.stringify(SESSAO));
}

/**
 * Clica no link como o navegador. Devolve o endereço a que ele leva, ou `null` se algum handler da página tomou o
 * clique (`preventDefault`): é o que um teste do `href` não vê, e um "Entrar" que vai direto ao login passaria nele.
 */
function clicarNoLink(link: HTMLElement): URL | null {
  let destino: URL | null = null;
  const observar = (evento: Event) => {
    if (!evento.defaultPrevented) destino = new URL((link as HTMLAnchorElement).href);
    evento.preventDefault(); // o jsdom não navega
  };
  document.addEventListener('click', observar);
  fireEvent.click(link);
  document.removeEventListener('click', observar);
  return destino;
}

describe('Header e a sessão', () => {
  it('com sessão mostra o e-mail e Sair e não mostra Entrar', () => {
    entrarComSessao();
    render(<Header />);
    expect(banner().getByText('joana@exemplo.com')).toBeInTheDocument();
    expect(banner().getByRole('button', { name: 'Sair' })).toBeInTheDocument();
    expect(banner().queryByRole('link', { name: 'Entrar' })).toBeNull();
    expect(banner().queryByRole('button', { name: 'Entrar' })).toBeNull();
  });

  it('sem sessão mostra Entrar levando a /entrar', () => {
    window.history.pushState({}, '', '/gerador-qr-code');
    render(<Header ferramenta />);
    expect(banner().queryByRole('button', { name: 'Sair' })).toBeNull();
    expect(banner().queryByText(/@/)).toBeNull();

    const destino = clicarNoLink(banner().getByRole('link', { name: 'Entrar' }));

    expect(destino?.href).toBe('https://tools.unumpeople.com.br/entrar');
    // o clique não começa o login: quem ainda não tem conta precisa chegar a "Criar conta grátis", que está em /entrar
    expect(irPara).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('tools-pkce-verificador')).toBeNull();
    expect(sessionStorage.getItem('tools-pkce-state')).toBeNull();
  });

  it('Entrar do cabeçalho guarda a página de origem e o Entrar de /entrar a leva ao authorize', async () => {
    window.history.pushState({}, '', '/gerador-qr-code');
    const cabecalho = render(<Header ferramenta />);

    const destino = clicarNoLink(banner().getByRole('link', { name: 'Entrar' }));
    expect(sessionStorage.getItem('tools-pkce-origem')).toBe('/gerador-qr-code');
    expect(irPara).not.toHaveBeenCalled();

    // a pessoa chega a /entrar pelo link, e é de lá que o login começa
    cabecalho.unmount();
    window.history.pushState({}, '', destino?.pathname);
    render(<EntrarPage />);
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Criar conta grátis' })).toHaveAttribute(
      'href',
      '/criar-conta',
    );
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(irPara).toHaveBeenCalledTimes(1));
    expect(sessionStorage.getItem('tools-pkce-origem')).toBe('/gerador-qr-code');
    const url = new URL(vi.mocked(irPara).mock.calls[0][0]);
    expect(`${url.origin}${url.pathname}`).toBe('https://auth.exemplo.test/oauth2/authorize');
    expect(url.searchParams.get('client_id')).toBe('cliente-do-tools');
  });

  it('Sair apaga tools-auth e volta a mostrar Entrar', () => {
    entrarComSessao();
    render(<Header />);

    fireEvent.click(banner().getByRole('button', { name: 'Sair' }));

    expect(localStorage.getItem('tools-auth')).toBeNull();
    expect(banner().getByRole('link', { name: 'Entrar' })).toBeInTheDocument();
    expect(banner().queryByRole('button', { name: 'Sair' })).toBeNull();
    expect(irPara).toHaveBeenCalledTimes(1);
  });

  it('depois do 401 mostra Sua sessão terminou. Entre de novo. e Entrar', async () => {
    entrarComSessao();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) })));
    render(<Header />);
    expect(banner().queryByText('Sua sessão terminou. Entre de novo.')).toBeNull();

    await act(async () => {
      await chamarApi('/me/tenants').catch(() => undefined);
    });

    expect(banner().getByText('Sua sessão terminou. Entre de novo.')).toBeInTheDocument();
    expect(clicarNoLink(banner().getByRole('link', { name: 'Entrar' }))?.pathname).toBe('/entrar');
    expect(banner().queryByText('joana@exemplo.com')).toBeNull();
    expect(localStorage.getItem('tools-auth')).toBeNull();
  });
});
