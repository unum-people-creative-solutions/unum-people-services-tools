import { expirarSessao, lerSessao } from './sessao';

/** A URL de uma rota da API: `NEXT_PUBLIC_API_URL` (sem barra no fim) mais o caminho. */
export function urlDaApi(caminho: string): string {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
  return `${base}${caminho}`;
}

/** Recusa da API: `status` sempre; o `error` e o `corpo` só quando o corpo JSON os traz. */
export class ApiError extends Error {
  status: number;
  error?: string;
  /** O corpo JSON da recusa, para quem precisa de um campo além do `error` (o `nivel` do `limite_diario`). */
  corpo?: unknown;

  constructor(status: number, error?: string, corpo?: unknown) {
    super(error ?? `Erro ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.error = error;
    this.corpo = corpo;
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
  if (!resposta.ok) throw await erroDaResposta(resposta);
  if (resposta.status === 204) return undefined as T;
  return (await resposta.json()) as T;
}

/** Chamada a uma rota pública: sem `Authorization` nem `X-Tenant-ID`, mesmo com sessão guardada; `POST` quando há corpo. */
export async function chamarPublica<T = unknown>(caminho: string, corpo?: unknown): Promise<T> {
  const resposta = await fetch(urlDaApi(caminho), {
    method: corpo === undefined ? 'GET' : 'POST',
    headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (!resposta.ok) throw await erroDaResposta(resposta);
  return (await resposta.json()) as T;
}

/** O `ApiError` de uma resposta recusada, com o `error` e o corpo JSON quando vierem. */
async function erroDaResposta(resposta: Response): Promise<ApiError> {
  const corpo: unknown = await resposta.json().catch(() => null);
  const erro = typeof corpo === 'object' && corpo !== null ? (corpo as { error?: unknown }).error : undefined;
  return new ApiError(resposta.status, typeof erro === 'string' ? erro : undefined, corpo ?? undefined);
}
