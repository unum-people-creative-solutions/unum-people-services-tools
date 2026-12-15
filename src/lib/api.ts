import { expirarSessao, lerSessao } from './sessao';

/** A URL de uma rota da API: `NEXT_PUBLIC_API_URL` (sem barra no fim) mais o caminho. */
export function urlDaApi(caminho: string): string {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
  return `${base}${caminho}`;
}

/** Recusa da API: `status` sempre; o `error` só quando o corpo JSON o traz. */
export class ApiError extends Error {
  status: number;
  error?: string;

  constructor(status: number, error?: string) {
    super(error ?? `Erro ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.error = error;
  }
}

interface Opcoes {
  method?: string;
  body?: unknown;
}

/**
 * Chama a API com a sessão: `Authorization: Bearer {idToken}` e `X-Tenant-ID: {tenantId}`, cada um só quando
 * existe. Um `401` apaga a sessão (door 2, sem renovação); qualquer outra recusa mantém.
 */
export async function chamarApi<T = unknown>(caminho: string, opcoes: Opcoes = {}): Promise<T> {
  const sessao = lerSessao();
  const cabecalhos: Record<string, string> = { 'Content-Type': 'application/json' };
  if (sessao?.idToken) cabecalhos.Authorization = `Bearer ${sessao.idToken}`;
  if (sessao?.tenantId) cabecalhos['X-Tenant-ID'] = sessao.tenantId;

  const resposta = await fetch(urlDaApi(caminho), {
    method: opcoes.method ?? 'GET',
    headers: cabecalhos,
    body: opcoes.body === undefined ? undefined : JSON.stringify(opcoes.body),
  });

  if (resposta.status === 401) expirarSessao();
  if (!resposta.ok) {
    const corpo: unknown = await resposta.json().catch(() => null);
    const erro = typeof corpo === 'object' && corpo !== null ? (corpo as { error?: unknown }).error : undefined;
    throw new ApiError(resposta.status, typeof erro === 'string' ? erro : undefined);
  }
  if (resposta.status === 204) return undefined as T;
  return (await resposta.json()) as T;
}
