/** A URL de uma rota da API: `NEXT_PUBLIC_API_URL` (sem barra no fim) mais o caminho. */
export function urlDaApi(caminho: string): string {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
  return `${base}${caminho}`;
}
