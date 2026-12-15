/**
 * A sessão do Tools no navegador (door 2): `localStorage` `tools-auth` com `email`, `idToken` e `tenantId`.
 * Sem renovação: um `401` da API apaga a sessão e a pessoa entra de novo.
 */

export const CHAVE_SESSAO = 'tools-auth';

export interface Sessao {
  email: string;
  idToken: string;
  /** A conta ativa: vai como `X-Tenant-ID`. Vazio até a conta ser escolhida. */
  tenantId: string;
}

type Ouvinte = () => void;
const ouvintes = new Set<Ouvinte>();
// Só na memória: a sessão acabou por um 401, e o cabeçalho avisa.
let expirada = false;

function avisar() {
  ouvintes.forEach((ouvinte) => ouvinte());
}

/** O texto guardado em `tools-auth`, sem ler: dois textos iguais valem a mesma sessão. */
export function lerSessaoBruta(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_SESSAO);
  } catch {
    return null;
  }
}

/** Lê a sessão de um texto guardado. JSON quebrado, ou sem `email` ou `idToken`, vale como sem sessão. */
export function lerSessaoDe(bruto: string | null): Sessao | null {
  if (bruto === null) return null;
  try {
    const lido: unknown = JSON.parse(bruto);
    if (typeof lido !== 'object' || lido === null) return null;
    const { email, idToken, tenantId } = lido as Record<string, unknown>;
    if (typeof email !== 'string' || email === '' || typeof idToken !== 'string' || idToken === '') return null;
    return { email, idToken, tenantId: typeof tenantId === 'string' ? tenantId : '' };
  } catch {
    return null;
  }
}

export function lerSessao(): Sessao | null {
  return lerSessaoDe(lerSessaoBruta());
}

export function gravarSessao(sessao: Sessao): void {
  window.localStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao));
  expirada = false;
  avisar();
}

/** "Sair": apaga a sessão. */
export function apagarSessao(): void {
  window.localStorage.removeItem(CHAVE_SESSAO);
  expirada = false;
  avisar();
}

/** Um `401` da API: apaga a sessão e marca que ela terminou. */
export function expirarSessao(): void {
  window.localStorage.removeItem(CHAVE_SESSAO);
  expirada = true;
  avisar();
}

export function sessaoExpirou(): boolean {
  return expirada;
}

/** Avisa quando a sessão muda aqui ou em outra aba. Devolve o cancelamento. */
export function assinarSessao(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte);
  const aoMudarEmOutraAba = (evento: StorageEvent) => {
    if (evento.key === null || evento.key === CHAVE_SESSAO) ouvinte();
  };
  window.addEventListener('storage', aoMudarEmOutraAba);
  return () => {
    ouvintes.delete(ouvinte);
    window.removeEventListener('storage', aoMudarEmOutraAba);
  };
}
