import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { concluirLogin, guardarOrigem, iniciarLogin, origemDoRetorno, sair } from '../login';
import { irPara } from '../navegar';

vi.mock('../navegar', () => ({ irPara: vi.fn() }));

const DOMINIO = 'https://auth.exemplo.test';
const CLIENTE = 'cliente-do-tools';
const RETORNO = 'https://tools.unumpeople.com.br/auth/callback';

/** Um id_token só com o corpo que importa: o Tools não confere a assinatura, a API confere. */
function idToken(claims: Record<string, unknown>): string {
  const corpo = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `cabecalho.${corpo}.assinatura`;
}

function lerSessaoGuardada() {
  const bruto = localStorage.getItem('tools-auth');
  return bruto === null ? null : JSON.parse(bruto);
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_COGNITO_HOSTED_UI_DOMAIN', DOMINIO);
  vi.stubEnv('NEXT_PUBLIC_COGNITO_TOOLS_CLIENT_ID', CLIENTE);
  vi.mocked(irPara).mockClear();
  sessionStorage.clear();
  localStorage.clear();
  window.history.pushState({}, '', '/');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('iniciarLogin', () => {
  it('guarda o verificador, o state e a origem no sessionStorage e navega', async () => {
    window.history.pushState({}, '', '/gerador-qr-code');
    await iniciarLogin();

    const verificador = sessionStorage.getItem('tools-pkce-verificador');
    const state = sessionStorage.getItem('tools-pkce-state');
    expect(verificador).toMatch(/^[A-Za-z0-9\-._~]{43,128}$/);
    expect(state).toMatch(/^[A-Za-z0-9\-._~]{43,128}$/);
    expect(sessionStorage.getItem('tools-pkce-origem')).toBe('/gerador-qr-code');
    expect(irPara).toHaveBeenCalledTimes(1);
    expect(vi.mocked(irPara).mock.calls[0][0]).toMatch(/^https:\/\/auth\.exemplo\.test\/oauth2\/authorize\?/);
  });

  it('a URL do authorize tem os 8 parâmetros do door 1', async () => {
    await iniciarLogin();

    const url = new URL(vi.mocked(irPara).mock.calls[0][0]);
    expect(`${url.origin}${url.pathname}`).toBe(`${DOMINIO}/oauth2/authorize`);
    expect([...url.searchParams.keys()].sort()).toEqual(
      [
        'client_id',
        'code_challenge',
        'code_challenge_method',
        'redirect_uri',
        'response_type',
        'scope',
        'state',
      ].sort(),
    );
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('client_id')).toBe(CLIENTE);
    expect(url.searchParams.get('redirect_uri')).toBe(RETORNO);
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('state')).toBe(sessionStorage.getItem('tools-pkce-state'));
    // o desafio é o S256 do verificador guardado
    const { desafioS256 } = await import('../pkce');
    expect(url.searchParams.get('code_challenge')).toBe(
      await desafioS256(sessionStorage.getItem('tools-pkce-verificador') as string),
    );
  });

  it('o domínio gravado sem https:// recebe o https://', async () => {
    vi.stubEnv('NEXT_PUBLIC_COGNITO_HOSTED_UI_DOMAIN', 'auth.unumpeople.com.br');
    await iniciarLogin();
    expect(vi.mocked(irPara).mock.calls[0][0]).toMatch(/^https:\/\/auth\.unumpeople\.com\.br\/oauth2\/authorize\?/);
  });

  it('partindo das páginas do próprio login a origem guardada é /', async () => {
    for (const caminho of ['/entrar', '/criar-conta', '/auth/callback']) {
      sessionStorage.removeItem('tools-pkce-origem'); // sem origem guardada antes
      window.history.pushState({}, '', caminho);
      await iniciarLogin();
      expect(sessionStorage.getItem('tools-pkce-origem'), caminho).toBe('/');
    }
  });

  it('partindo das páginas do próprio login com uma origem guardada a mantém no authorize', async () => {
    for (const caminho of ['/entrar', '/criar-conta', '/auth/callback']) {
      sessionStorage.clear();
      window.history.pushState({}, '', '/gerador-qr-code?tipo=pix');
      guardarOrigem();
      window.history.pushState({}, '', caminho);
      vi.mocked(irPara).mockClear();

      await iniciarLogin();

      expect(sessionStorage.getItem('tools-pkce-origem'), caminho).toBe('/gerador-qr-code?tipo=pix');
      expect(vi.mocked(irPara).mock.calls[0][0], caminho).toMatch(/^https:\/\/auth\.exemplo\.test\/oauth2\/authorize\?/);
    }
  });
});

describe('guardarOrigem', () => {
  it('guarda a página atual, com a consulta, sem iniciar o login', () => {
    window.history.pushState({}, '', '/gerador-qr-code?tipo=pix');

    guardarOrigem();

    expect(sessionStorage.getItem('tools-pkce-origem')).toBe('/gerador-qr-code?tipo=pix');
    expect(sessionStorage.getItem('tools-pkce-verificador')).toBeNull();
    expect(sessionStorage.getItem('tools-pkce-state')).toBeNull();
    expect(irPara).not.toHaveBeenCalled();
  });
});

describe('origem do retorno', () => {
  it('só caminho do próprio site, senão /', () => {
    expect(origemDoRetorno('/gerador-qr-code')).toBe('/gerador-qr-code');
    expect(origemDoRetorno('/gerador-qr-code?tipo=pix')).toBe('/gerador-qr-code?tipo=pix');
    for (const ruim of [
      'https://evil.example/x',
      '//evil.example',
      '/\\evil.example',
      '/\t/evil.example',
      'javascript:alert(1)',
      'gerador-qr-code',
      '',
      null,
    ]) {
      expect(origemDoRetorno(ruim), String(ruim)).toBe('/');
    }
  });
});

function instalarTroca(resposta: { ok: boolean; status?: number; corpo?: unknown } | 'rede') {
  const chamadas: Array<{ url: string; init: RequestInit }> = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      chamadas.push({ url, init });
      if (resposta === 'rede') throw new TypeError('Failed to fetch');
      return { ok: resposta.ok, status: resposta.status ?? (resposta.ok ? 200 : 400), json: async () => resposta.corpo };
    }),
  );
  return chamadas;
}

function prepararRetorno() {
  sessionStorage.setItem('tools-pkce-verificador', 'verificador-guardado');
  sessionStorage.setItem('tools-pkce-state', 'state-guardado');
}

const TOKEN_OK = idToken({ email: 'joana@exemplo.com', 'custom:tenant_id': 'conta-do-token' });

describe('concluirLogin', () => {
  it('a troca em /oauth2/token leva os 5 campos do door 1', async () => {
    const chamadas = instalarTroca({ ok: true, corpo: { id_token: TOKEN_OK } });
    prepararRetorno();

    await concluirLogin({ code: 'codigo-1', state: 'state-guardado' });

    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].url).toBe(`${DOMINIO}/oauth2/token`);
    expect(chamadas[0].init.method).toBe('POST');
    expect((chamadas[0].init.headers as Record<string, string>)['Content-Type']).toBe(
      'application/x-www-form-urlencoded',
    );
    const corpo = new URLSearchParams(chamadas[0].init.body as string);
    expect([...corpo.keys()].sort()).toEqual(['client_id', 'code', 'code_verifier', 'grant_type', 'redirect_uri']);
    expect(corpo.get('grant_type')).toBe('authorization_code');
    expect(corpo.get('client_id')).toBe(CLIENTE);
    expect(corpo.get('code')).toBe('codigo-1');
    expect(corpo.get('redirect_uri')).toBe(RETORNO);
    expect(corpo.get('code_verifier')).toBe('verificador-guardado');
  });

  it('guarda a sessão do door 2 e apaga o verificador e o state', async () => {
    instalarTroca({ ok: true, corpo: { id_token: TOKEN_OK } });
    prepararRetorno();

    await concluirLogin({ code: 'codigo-1', state: 'state-guardado' });

    expect(lerSessaoGuardada()).toEqual({ email: 'joana@exemplo.com', idToken: TOKEN_OK, tenantId: '' });
    expect(sessionStorage.getItem('tools-pkce-verificador')).toBeNull();
    expect(sessionStorage.getItem('tools-pkce-state')).toBeNull();
  });

  it('devolve a origem guardada, só se for caminho do próprio site, e apaga a origem', async () => {
    instalarTroca({ ok: true, corpo: { id_token: TOKEN_OK } });
    prepararRetorno();
    sessionStorage.setItem('tools-pkce-origem', '/gerador-qr-code');
    const sessao = await concluirLogin({ code: 'codigo-1', state: 'state-guardado' });
    expect(sessao.origem).toBe('/gerador-qr-code');
    expect(sessionStorage.getItem('tools-pkce-origem')).toBeNull();

    prepararRetorno();
    sessionStorage.setItem('tools-pkce-origem', 'https://evil.example/x');
    expect((await concluirLogin({ code: 'codigo-2', state: 'state-guardado' })).origem).toBe('/');
  });

  it('os 7 retornos inválidos falham sem guardar sessão', async () => {
    const casos: Array<[string, () => void, { code: string | null; state: string | null }]> = [
      ['state que não confere', () => instalarTroca({ ok: true, corpo: { id_token: TOKEN_OK } }), { code: 'c', state: 'outro' }],
      ['sem code', () => instalarTroca({ ok: true, corpo: { id_token: TOKEN_OK } }), { code: null, state: 'state-guardado' }],
      ['sem state', () => instalarTroca({ ok: true, corpo: { id_token: TOKEN_OK } }), { code: 'c', state: null }],
      [
        'sem verificador no sessionStorage',
        () => {
          instalarTroca({ ok: true, corpo: { id_token: TOKEN_OK } });
          sessionStorage.removeItem('tools-pkce-verificador');
        },
        { code: 'c', state: 'state-guardado' },
      ],
      ['troca recusada', () => instalarTroca({ ok: false, status: 400, corpo: { error: 'invalid_grant' } }), { code: 'c', state: 'state-guardado' }],
      ['falha de rede na troca', () => instalarTroca('rede'), { code: 'c', state: 'state-guardado' }],
      ['id_token sem e-mail', () => instalarTroca({ ok: true, corpo: { id_token: idToken({ sub: 'abc' }) } }), { code: 'c', state: 'state-guardado' }],
    ];
    expect(casos).toHaveLength(7);
    for (const [nome, preparar, retorno] of casos) {
      sessionStorage.clear();
      localStorage.clear();
      prepararRetorno();
      preparar();
      await expect(concluirLogin(retorno), nome).rejects.toThrow();
      expect(localStorage.getItem('tools-auth'), nome).toBeNull();
    }
  });

  it('o mesmo retorno não vale duas vezes', async () => {
    instalarTroca({ ok: true, corpo: { id_token: TOKEN_OK } });
    prepararRetorno();

    await concluirLogin({ code: 'codigo-1', state: 'state-guardado' });
    localStorage.clear();
    await expect(concluirLogin({ code: 'codigo-1', state: 'state-guardado' })).rejects.toThrow();
    expect(localStorage.getItem('tools-auth')).toBeNull();
  });
});

describe('sair', () => {
  it('a URL do logout do Cognito leva o cliente do Tools e a saída fixa', () => {
    sair();

    expect(irPara).toHaveBeenCalledTimes(1);
    const url = new URL(vi.mocked(irPara).mock.calls[0][0]);
    expect(`${url.origin}${url.pathname}`).toBe(`${DOMINIO}/logout`);
    expect(url.searchParams.get('client_id')).toBe(CLIENTE);
    expect(url.searchParams.get('logout_uri')).toBe('https://tools.unumpeople.com.br/');
  });

  it('apaga tools-auth antes de sair', () => {
    localStorage.setItem('tools-auth', JSON.stringify({ email: 'joana@exemplo.com', idToken: 'x', tenantId: '' }));
    sair();
    expect(localStorage.getItem('tools-auth')).toBeNull();
  });
});
