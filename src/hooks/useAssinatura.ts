'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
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
 * navegador vale o que está no `localStorage` quando a pessoa chega. Enquanto a pessoa não mexe, o
 * estado é o guardado; a partir da primeira mudança, o estado é o da tela e é ele que vai sendo
 * gravado. `guardado` é o que veio do aparelho ao chegar, para a tela decidir o que abrir: o que se
 * grava durante a visita não volta a ser `guardado`. Depois de "Sim, apagar", a pessoa está como quem
 * chega a um aparelho vazio, e `guardado` passa a ser `null`.
 */
export function useAssinatura() {
  // O React chama o `getSnapshot` a cada render; sem guardar a primeira leitura, ele devolveria o que
  // a própria tela acabou de gravar.
  const lidoAoChegar = useRef<{ texto: string | null } | null>(null);
  const lerAoChegar = useCallback(() => {
    lidoAoChegar.current ??= { texto: lerTextoDaAssinatura() };
    return lidoAoChegar.current.texto;
  }, []);
  const texto = useSyncExternalStore(semAssinatura, lerAoChegar, () => null);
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
    lidoAoChegar.current = { texto: null };
    setApagado(true);
    setEditado(ASSINATURA_PADRAO);
  }, []);

  const { campos, modelo, cor, imagem } = estado;
  const aparencia = useMemo<Aparencia>(() => ({ modelo, cor, imagem }), [modelo, cor, imagem]);

  return { campos, aparencia, guardado, mudarCampo, mudarAparencia, apagar };
}
