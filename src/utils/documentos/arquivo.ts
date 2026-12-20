// O nome do arquivo do documento: `orcamento-12-maria-jose-souza.pdf`.

/** O texto em minúsculas, sem acento, com um `-` no lugar de cada sequência que não é letra nem número, e no máximo `maximo` caracteres. */
export function paraNomeDeArquivo(texto: string, maximo: number): string {
  const limpo = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return limpo.slice(0, maximo).replace(/-+$/, '');
}

/** `{prefixo}-{numero}-{cliente}.pdf`; sem nada aproveitável no nome do cliente, `{prefixo}-{numero}.pdf`. */
export function nomeDoArquivoDoDocumento(prefixo: string, numero: number, cliente: string): string {
  const doCliente = paraNomeDeArquivo(cliente, 40);
  return doCliente ? `${prefixo}-${numero}-${doCliente}.pdf` : `${prefixo}-${numero}.pdf`;
}
