'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { NomeDoCampo } from '../utils/assinatura/campos';
import type { Aparencia } from '../utils/assinatura/html';
import {
  ASSINATURA_PADRAO,
  gravarAssinatura,
  lerAssinaturaDoTexto,
  lerTextoDaAssinatura,
  type AssinaturaGuardada,
} from '../utils/assinatura/armazenamento';

// O armazenamento não muda sozinho durante a visita: não há o que assinar.
const semAssinatura = () => () => undefined;

/**
 * Os campos e a aparência do gerador de assinatura, guardados no aparelho (door 4).
 *
 * O texto guardado é lido como uma "fonte externa": no servidor vale `null` (página vazia) e no
 * navegador vale o que está no `localStorage`. Enquanto a pessoa não mexe, o estado é o guardado; a
 * partir da primeira mudança, o estado é o da tela e é ele que vai sendo gravado. `guardado` é o que
 * veio do aparelho, para a tela decidir o que abrir ao chegar.
 */
export function useAssinatura() {
  const texto = useSyncExternalStore(semAssinatura, lerTextoDaAssinatura, () => null);
  const guardado = useMemo(() => lerAssinaturaDoTexto(texto), [texto]);
  const [editado, setEditado] = useState<AssinaturaGuardada | null>(null);
  const estado = editado ?? guardado ?? ASSINATURA_PADRAO;

  useEffect(() => {
    if (editado !== null) gravarAssinatura(editado);
  }, [editado]);

  const mudarCampo = useCallback(
    (campo: NomeDoCampo, valor: string) =>
      setEditado((atual) => {
        const base = atual ?? guardado ?? ASSINATURA_PADRAO;
        return { ...base, campos: { ...base.campos, [campo]: valor } };
      }),
    [guardado],
  );
  const mudarAparencia = useCallback(
    (parte: Partial<Aparencia>) => setEditado((atual) => ({ ...(atual ?? guardado ?? ASSINATURA_PADRAO), ...parte })),
    [guardado],
  );

  const { campos, modelo, cor, imagem } = estado;
  const aparencia = useMemo<Aparencia>(() => ({ modelo, cor, imagem }), [modelo, cor, imagem]);

  return { campos, aparencia, guardado, mudarCampo, mudarAparencia };
}
