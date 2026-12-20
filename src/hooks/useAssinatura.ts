'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { NomeDoCampo } from '../utils/assinatura/campos';
import type { Aparencia } from '../utils/assinatura/html';
import {
  apagarAssinatura,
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
  // Depois de apagar, o estado da tela é o padrão, mas só volta a ser gravado na próxima mudança.
  const [apagado, setApagado] = useState(false);
  const estado = editado ?? guardado ?? ASSINATURA_PADRAO;

  useEffect(() => {
    if (editado !== null && !apagado) gravarAssinatura(editado);
  }, [editado, apagado]);

  const mudarCampo = useCallback(
    (campo: NomeDoCampo, valor: string) => {
      setApagado(false);
      setEditado((atual) => {
        const base = atual ?? guardado ?? ASSINATURA_PADRAO;
        return { ...base, campos: { ...base.campos, [campo]: valor } };
      });
    },
    [guardado],
  );
  const mudarAparencia = useCallback(
    (parte: Partial<Aparencia>) => {
      setApagado(false);
      setEditado((atual) => ({ ...(atual ?? guardado ?? ASSINATURA_PADRAO), ...parte }));
    },
    [guardado],
  );
  // "Apagar o que eu digitei": tira a chave e volta ao padrão, sem gravar o padrão no lugar.
  const apagar = useCallback(() => {
    apagarAssinatura();
    setApagado(true);
    setEditado(ASSINATURA_PADRAO);
  }, []);

  const { campos, modelo, cor, imagem } = estado;
  const aparencia = useMemo<Aparencia>(() => ({ modelo, cor, imagem }), [modelo, cor, imagem]);

  return { campos, aparencia, guardado, mudarCampo, mudarAparencia, apagar };
}
