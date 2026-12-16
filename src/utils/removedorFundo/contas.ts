// As contas da pessoa para o seletor "Conta": `GET /me/tenants` traz uma por item, com o `id` e o `nome_negocio`.

export interface ContaDoSeletor {
  id: string;
  nome: string;
}

/** Itens sem `id` não servem de opção; sem `nome_negocio`, o nome é o próprio `id`. */
export function contasDoSeletor(lista: unknown): ContaDoSeletor[] {
  if (!Array.isArray(lista)) return [];
  const contas: ContaDoSeletor[] = [];
  for (const item of lista as Array<Record<string, unknown> | null>) {
    const id = item?.id;
    if (typeof id !== 'string' || id === '') continue;
    const nome = item?.nome_negocio;
    contas.push({ id, nome: typeof nome === 'string' && nome !== '' ? nome : id });
  }
  return contas;
}
