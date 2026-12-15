import { chamarApi } from './api';
import { lerToken } from './jwt';
import { gravarSessao, lerSessao } from './sessao';

/** Uma conta da pessoa, como `GET /me/tenants` a devolve. O Tools só precisa do `id`. */
export interface Conta {
  id: string;
}

/**
 * Qual conta fica ativa: a guardada, se ainda está na lista; senão a do `custom:tenant_id` do token, se está;
 * senão a primeira. Sem contas, `null`.
 */
export function escolherContaAtiva({
  contas,
  guardada,
  doToken,
}: {
  contas: Conta[];
  guardada: string | null;
  doToken: string | null;
}): Conta | null {
  const porId = (id: string | null) => (id ? contas.find((conta) => conta.id === id) : undefined);
  return porId(guardada) ?? porId(doToken) ?? contas[0] ?? null;
}

/** Chama `GET /me/tenants` com a sessão e grava a conta escolhida em `tenantId` de `tools-auth`. */
export async function carregarContaAtiva(): Promise<void> {
  const sessao = lerSessao();
  if (!sessao) return;
  const contas = await chamarApi<Conta[]>('/me/tenants');
  const escolhida = escolherContaAtiva({
    contas: Array.isArray(contas) ? contas : [],
    guardada: sessao.tenantId || null,
    doToken: lerToken(sessao.idToken).tenantId,
  });
  // a sessão pode ter acabado durante a chamada (um 401): nesse caso não a recria
  const atual = lerSessao();
  if (escolhida && atual) gravarSessao({ ...atual, tenantId: escolhida.id });
}
