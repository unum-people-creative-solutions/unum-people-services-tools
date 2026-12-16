import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, chamarApi } from '../api';

const API = 'https://api.exemplo.test';

let chamadas: Array<{ url: string; init: RequestInit }>;

function instalarFetch(status: number, corpo: unknown = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      chamadas.push({ url, init });
      return { ok: status < 400, status, json: async () => corpo };
    }),
  );
}

const cabecalhos = (i = 0) => chamadas[i].init.headers as Record<string, string>;

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_URL', `${API}/`);
  chamadas = [];
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('api', () => {
  it('manda Authorization e X-Tenant-ID só quando existem', async () => {
    instalarFetch(200, { ok: true });

    localStorage.setItem('tools-auth', JSON.stringify({ email: 'joana@exemplo.com', idToken: 'token-1', tenantId: 'conta-a' }));
    await chamarApi('/me/tenants');
    expect(chamadas[0].url).toBe(`${API}/me/tenants`);
    expect(cabecalhos(0).Authorization).toBe('Bearer token-1');
    expect(cabecalhos(0)['X-Tenant-ID']).toBe('conta-a');

    localStorage.setItem('tools-auth', JSON.stringify({ email: 'joana@exemplo.com', idToken: 'token-1', tenantId: '' }));
    await chamarApi('/me/tenants');
    expect(cabecalhos(1).Authorization).toBe('Bearer token-1');
    expect(cabecalhos(1)).not.toHaveProperty('X-Tenant-ID');

    localStorage.clear();
    await chamarApi('/me/tenants');
    expect(cabecalhos(2)).not.toHaveProperty('Authorization');
    expect(cabecalhos(2)).not.toHaveProperty('X-Tenant-ID');
  });

  it('um 401 apaga tools-auth', async () => {
    localStorage.setItem('tools-auth', JSON.stringify({ email: 'joana@exemplo.com', idToken: 'token-1', tenantId: 'conta-a' }));
    instalarFetch(401, { error: 'nao_autenticado' });

    await expect(chamarApi('/me/tenants')).rejects.toMatchObject({ status: 401 });
    expect(localStorage.getItem('tools-auth')).toBeNull();
  });

  it('403 e 500 mantêm a sessão', async () => {
    const sessao = JSON.stringify({ email: 'joana@exemplo.com', idToken: 'token-1', tenantId: 'conta-a' });
    for (const status of [403, 500]) {
      localStorage.setItem('tools-auth', sessao);
      instalarFetch(status, { error: 'recusado' });
      const erro = await chamarApi('/me/tenants').catch((e: unknown) => e);
      expect(erro).toBeInstanceOf(ApiError);
      expect((erro as ApiError).status).toBe(status);
      expect(localStorage.getItem('tools-auth'), String(status)).toBe(sessao);
    }
  });
});
