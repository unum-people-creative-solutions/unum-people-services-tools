'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  gravarPreferencias,
  lerPreferenciasDoTexto,
  lerTextoDoRemovedor,
  novoVisitanteId,
  textoDasPreferencias,
} from '../utils/removedorFundo/armazenamento';
import { TIPO_PADRAO, type TipoDaImagem } from '../utils/removedorFundo/tipos';

// O armazenamento não muda sozinho durante a visita: não há o que assinar.
const semAssinatura = () => () => undefined;

/**
 * O `visitante_id` e o último tipo do removedor de fundo (`tools-removedor:v1`). No servidor e na primeira pintura
 * vale "Produto"; o navegador lê o guardado logo em seguida. Ao abrir a página, um `visitante_id` ausente ou
 * inválido é trocado por um UUID v4 novo, gravado.
 *
 * O `visitante_id` é de quem não entrou: `anonimo` é verdadeiro só depois de o navegador saber que não há sessão.
 * Antes disso (servidor, pintura da hidratação) e com sessão, nada gera nem grava o id; um que já estava guardado
 * fica como está, e o tipo escolhido segue sendo guardado.
 */
export function usePreferenciasDoRemovedor(anonimo: boolean) {
  const texto = useSyncExternalStore(semAssinatura, lerTextoDoRemovedor, () => null);
  const guardado = useMemo(() => lerPreferenciasDoTexto(texto), [texto]);
  const [escolhido, setEscolhido] = useState<TipoDaImagem | null>(null);
  const tipo = escolhido ?? guardado.tipo ?? TIPO_PADRAO;
  // Fica na memória mesmo quando o navegador não deixa gravar: o recorte desta visita leva o mesmo id.
  const visitante = useRef<string | null>(null);

  // Lê o aparelho na hora, não o valor da pintura: na hidratação a primeira pintura é a do servidor (nada
  // guardado), e decidir por ela trocaria o id guardado por um novo.
  const garantirVisitante = useCallback((): string => {
    if (visitante.current === null) {
      visitante.current = lerPreferenciasDoTexto(lerTextoDoRemovedor()).visitanteId ?? novoVisitanteId();
    }
    return visitante.current;
  }, []);

  useEffect(() => {
    if (!anonimo) return;
    const atual = lerTextoDoRemovedor();
    const { tipo: tipoGuardado } = lerPreferenciasDoTexto(atual);
    const id = garantirVisitante();
    // Grava o que vale: o id (novo, se o guardado não servia) e o tipo, sem campos inválidos.
    if (atual !== textoDasPreferencias(id, tipoGuardado)) gravarPreferencias(id, tipoGuardado);
  }, [anonimo, garantirVisitante]);

  const escolherTipo = useCallback(
    (novo: TipoDaImagem) => {
      setEscolhido(novo);
      // Com sessão não nasce `visitante_id`: o tipo é guardado junto do id que já estava lá, se havia.
      const id = anonimo ? garantirVisitante() : lerPreferenciasDoTexto(lerTextoDoRemovedor()).visitanteId;
      gravarPreferencias(id, novo);
    },
    [anonimo, garantirVisitante],
  );

  return { tipo, escolherTipo, visitanteId: garantirVisitante };
}
