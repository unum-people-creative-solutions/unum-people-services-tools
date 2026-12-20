'use client';

import React from 'react';

/**
 * O erro de um campo só aparece depois que a pessoa sai dele com o valor errado; a partir daí acompanha a digitação.
 * `erros` é o mapa chave → mensagem que `errosDoRecibo` e `errosDoOrcamento` devolvem.
 */
export function useErrosVisiveis(erros: Record<string, string>) {
  const [visiveis, setVisiveis] = React.useState<ReadonlySet<string>>(() => new Set());

  const erroDe = (chave: string) => (visiveis.has(chave) ? erros[chave] : undefined);

  const sairDe = (chaves: string[]) => {
    const comErro = chaves.filter((chave) => erros[chave] && !visiveis.has(chave));
    if (comErro.length > 0) setVisiveis(new Set([...visiveis, ...comErro]));
  };

  /** Some o erro visível das chaves que começam com `prefixo`; sem prefixo, de todas. */
  const esquecer = (prefixo = '') => setVisiveis((atual) => new Set([...atual].filter((chave) => !chave.startsWith(prefixo))));

  return { erroDe, sairDe, esquecer };
}
