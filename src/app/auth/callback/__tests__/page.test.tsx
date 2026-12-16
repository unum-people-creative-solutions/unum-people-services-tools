import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CallbackPage from '../page';
import { iniciarLogin } from '@/lib/login';

const replace = vi.fn();

vi.mock('next/image', () => ({
  default: () => null,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
}));
vi.mock('@/lib/login', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('@/lib/login')>()),
  iniciarLogin: vi.fn(),
}));

const API = 'https://api.exemplo.test';
const DOMINIO = 'https://auth.exemplo.test';

function idToken(claims: Record<string, unknown>): string {
  const corpo = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `cabecalho.${corpo}.assinatura`;
}

const TOKEN = idToken({ email: 'joana@exemplo.com', 'custom:tenant_id': 'conta-b' });

type Chamada = { url: string; init: RequestInit };
let chamadas: Chamada[];
let respostaDaTroca: Promise<{ ok: boolean; status: number; corpo?: unknown }> | 'rede';
let contas: Array<{ id: string }>;

function instalarFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      chamadas.push({ url, init });
      if (url === `${DOMINIO}/oauth2/token`) {
        if (respostaDaTroca === 'rede') throw new TypeError('Failed to fetch');
        const resposta = await respostaDaTroca;
        return { ok: resposta.ok, status: resposta.status, json: async () => resposta.corpo };
      }
      if (url === `${API}/me/tenants`) return { ok: true, status: 200, json: async () => contas };
      throw new Error(`chamada inesperada: ${url}`);
    }),
  );
}

function prepararRetorno({ verificador = true, origem }: { verificador?: boolean; origem?: string } = {}) {
  if (verificador) sessionStorage.setItem('tools-pkce-verificador', 'verificador-guardado');
  sessionStorage.setItem('tools-pkce-state', 'state-guardado');
  if (origem !== undefined) sessionStorage.setItem('tools-pkce-origem', origem);
}

function abrirRetorno(consulta = '?code=codigo-1&state=state-guardado') {
  window.history.pushState({}, '', `/auth/callback${consulta}`);
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_URL', API);
  vi.stubEnv('NEXT_PUBLIC_COGNITO_HOSTED_UI_DOMAIN', DOMINIO);
  vi.stubEnv('NEXT_PUBLIC_COGNITO_TOOLS_CLIENT_ID', 'cliente-do-tools');
  chamadas = [];
  contas = [{ id: 'conta-a' }, { id: 'conta-b' }];
  respostaDaTroca = Promise.resolve({ ok: true, status: 200, corpo: { id_token: TOKEN } });
  replace.mockClear();
  vi.mocked(iniciarLogin).mockClear();
  sessionStorage.clear();
  localStorage.clear();
  instalarFetch();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const principal = () => within(screen.getByRole('main'));

describe('página /auth/callback', () => {
  it('mostra o loader de 56 px e Entrando… durante a troca', async () => {
    let concluirTroca!: (resposta: { ok: boolean; status: number; corpo?: unknown }) => void;
    respostaDaTroca = new Promise((resolver) => (concluirTroca = resolver));
    prepararRetorno();
    abrirRetorno();

    render(<CallbackPage />);

    expect(await principal().findByText('Entrando…')).toBeInTheDocument();
    const loader = screen.getByRole('main').querySelector('svg.up-loader');
    expect(loader).not.toBeNull();
    expect(loader).toHaveAttribute('width', '56');
    expect(replace).not.toHaveBeenCalled();

    concluirTroca({ ok: true, status: 200, corpo: { id_token: TOKEN } });
    await waitFor(() => expect(replace).toHaveBeenCalled());
  });

  it('volta à página de origem e a / quando não há', async () => {
    prepararRetorno({ origem: '/gerador-qr-code' });
    abrirRetorno();
    const primeira = render(<CallbackPage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/gerador-qr-code'));
    primeira.unmount();

    replace.mockClear();
    prepararRetorno();
    abrirRetorno();
    render(<CallbackPage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });

  it('os 7 retornos inválidos mostram a falha e o botão Entrar', async () => {
    const casos: Array<[string, () => void, string]> = [
      ['state que não confere', () => prepararRetorno(), '?code=codigo-1&state=outro'],
      ['sem code', () => prepararRetorno(), '?state=state-guardado'],
      ['sem state', () => prepararRetorno(), '?code=codigo-1'],
      ['sem verificador', () => prepararRetorno({ verificador: false }), '?code=codigo-1&state=state-guardado'],
      [
        'troca recusada',
        () => {
          respostaDaTroca = Promise.resolve({ ok: false, status: 400, corpo: { error: 'invalid_grant' } });
          prepararRetorno();
        },
        '?code=codigo-1&state=state-guardado',
      ],
      [
        'falha de rede na troca',
        () => {
          respostaDaTroca = 'rede';
          prepararRetorno();
        },
        '?code=codigo-1&state=state-guardado',
      ],
      [
        'id_token sem e-mail',
        () => {
          respostaDaTroca = Promise.resolve({ ok: true, status: 200, corpo: { id_token: idToken({ sub: 'abc' }) } });
          prepararRetorno();
        },
        '?code=codigo-1&state=state-guardado',
      ],
    ];
    expect(casos).toHaveLength(7);
    for (const [nome, preparar, consulta] of casos) {
      sessionStorage.clear();
      localStorage.clear();
      respostaDaTroca = Promise.resolve({ ok: true, status: 200, corpo: { id_token: TOKEN } });
      preparar();
      abrirRetorno(consulta);
      const { unmount } = render(<CallbackPage />);
      expect(await principal().findByText('Não foi possível entrar. Tente de novo.'), nome).toBeInTheDocument();
      expect(principal().getByRole('button', { name: 'Entrar' }), nome).toBeInTheDocument();
      expect(replace, nome).not.toHaveBeenCalled();
      expect(localStorage.getItem('tools-auth'), nome).toBeNull();
      unmount();
    }
  });

  it('o botão Entrar da falha inicia o login de novo', async () => {
    abrirRetorno('?state=state-guardado');
    prepararRetorno();
    render(<CallbackPage />);
    fireEvent.click(await principal().findByRole('button', { name: 'Entrar' }));
    expect(iniciarLogin).toHaveBeenCalledTimes(1);
  });

  it('em StrictMode troca o código uma vez', async () => {
    prepararRetorno();
    abrirRetorno();

    render(
      <StrictMode>
        <CallbackPage />
      </StrictMode>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(chamadas.filter((c) => c.url === `${DOMINIO}/oauth2/token`)).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem('tools-auth') as string)).toMatchObject({
      email: 'joana@exemplo.com',
      idToken: TOKEN,
    });
    expect(screen.queryByText('Não foi possível entrar. Tente de novo.')).toBeNull();
  });

  it('chama GET /me/tenants e guarda a conta ativa em tenantId', async () => {
    prepararRetorno();
    abrirRetorno();

    render(<CallbackPage />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    const tenants = chamadas.filter((c) => c.url === `${API}/me/tenants`);
    expect(tenants).toHaveLength(1);
    expect(tenants[0].init.method ?? 'GET').toBe('GET');
    expect((tenants[0].init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    // a conta do token (conta-b) está na lista, então vence a primeira (conta-a)
    expect(JSON.parse(localStorage.getItem('tools-auth') as string)).toEqual({
      email: 'joana@exemplo.com',
      idToken: TOKEN,
      tenantId: 'conta-b',
    });
  });
});
