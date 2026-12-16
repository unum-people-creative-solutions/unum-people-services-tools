import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { urlDoTermo } from '../termo';

const API = 'https://api.exemplo.test';

function responder(corpo: unknown, ok = true) {
  return vi.fn().mockResolvedValue({ ok, json: async () => corpo });
}

describe('urlDoTermo', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', API);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('os 5 casos do termo', async () => {
    // 1. o primeiro plano que tem term_url, só em https://
    const fetchComTermo = responder({
      plans: [{ id: 'a' }, { id: 'b', term_url: 'https://exemplo.test/termo-b' }, { id: 'c', term_url: 'https://exemplo.test/termo-c' }],
    });
    vi.stubGlobal('fetch', fetchComTermo);
    await expect(urlDoTermo()).resolves.toBe('https://exemplo.test/termo-b');
    expect(fetchComTermo.mock.calls[0][0]).toBe(`${API}/public/plans`);

    // 2. plano sem term_url
    vi.stubGlobal('fetch', responder({ plans: [{ id: 'a' }, { id: 'b', term_url: '' }] }));
    await expect(urlDoTermo()).resolves.toBeNull();

    // 3. term_url em http://
    vi.stubGlobal('fetch', responder({ plans: [{ id: 'a', term_url: 'http://exemplo.test/termo' }] }));
    await expect(urlDoTermo()).resolves.toBeNull();

    // 4. resposta não ok
    vi.stubGlobal('fetch', responder({ plans: [{ id: 'a', term_url: 'https://exemplo.test/termo' }] }, false));
    await expect(urlDoTermo()).resolves.toBeNull();

    // 5. falha de rede
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(urlDoTermo()).resolves.toBeNull();
  });

  it('um corpo que não tem a lista de planos vale como sem termo', async () => {
    for (const corpo of [null, [], {}, { plans: 'x' }, { plans: [null] }]) {
      vi.stubGlobal('fetch', responder(corpo));
      await expect(urlDoTermo()).resolves.toBeNull();
    }
  });
});
