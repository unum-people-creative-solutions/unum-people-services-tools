import { urlDaApi } from './api';

/**
 * O link do termo de uso: o `term_url` do primeiro plano de `GET /public/plans` que o tem, como na bio.
 * Só `https://` passa. Sem plano com termo, com o termo em `http://`, com resposta que não é ok ou com a
 * API fora do ar, vale `null`: a página segue sem o link.
 */
export async function urlDoTermo(): Promise<string | null> {
  try {
    const resposta = await fetch(urlDaApi('/public/plans'), { next: { revalidate: 300 } });
    if (!resposta.ok) return null;
    const dados: unknown = await resposta.json();
    const planos = typeof dados === 'object' && dados !== null ? (dados as { plans?: unknown }).plans : undefined;
    if (!Array.isArray(planos)) return null;
    const primeiro = planos.find((plano) => typeof plano?.term_url === 'string' && plano.term_url !== '');
    const url: string | undefined = primeiro?.term_url;
    return url?.startsWith('https://') ? url : null;
  } catch {
    return null;
  }
}
