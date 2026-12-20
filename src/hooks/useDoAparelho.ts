'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

/** Como um dado vai e volta do aparelho. Deve ser um objeto de módulo: o hook confia que ele não muda. */
export interface ArmazenamentoDoAparelho<Chegada, T> {
  /** O que o aparelho tem quando a pessoa chega (o texto guardado e o que mais a leitura precisar). */
  chegar: () => Chegada;
  /** O que o servidor assume: o aparelho vazio, sem relógio. */
  doServidor: Chegada;
  /** O aparelho depois de apagar tudo. */
  vazia: () => Chegada;
  interpretar: (chegada: Chegada) => T;
  gravar: (valor: T) => void;
  apagar: () => void;
}

// O armazenamento não muda sozinho durante a visita: não há o que assinar.
const semAssinatura = () => () => undefined;

/**
 * Um dado guardado no aparelho (door 2). O que há no `localStorage` é lido como uma "fonte externa": no
 * servidor vale o aparelho vazio e no navegador vale o que está lá quando a pessoa chega. Enquanto a pessoa
 * não mexe, o estado é o guardado e nada é gravado; a partir da primeira mudança, o estado é o da tela e é
 * ele que vai sendo gravado. `guardado` é o que veio ao chegar, para a tela decidir o que abrir. Depois de
 * `apagar`, a pessoa está como quem chega a um aparelho vazio.
 */
export function useDoAparelho<Chegada, T>(armazenamento: ArmazenamentoDoAparelho<Chegada, T>) {
  // O React chama o `getSnapshot` a cada render; sem guardar a primeira leitura, ele devolveria o que a
  // própria tela acabou de gravar.
  const lidoAoChegar = useRef<{ chegada: Chegada } | null>(null);
  const lerAoChegar = useCallback(() => {
    lidoAoChegar.current ??= { chegada: armazenamento.chegar() };
    return lidoAoChegar.current.chegada;
  }, [armazenamento]);
  const doServidor = useCallback(() => armazenamento.doServidor, [armazenamento]);
  const chegada = useSyncExternalStore(semAssinatura, lerAoChegar, doServidor);

  const guardado = useMemo(() => armazenamento.interpretar(chegada), [armazenamento, chegada]);
  const [editado, setEditado] = useState<T | null>(null);
  // Depois de apagar, o estado da tela é o padrão, mas só volta a ser gravado na próxima mudança.
  const [apagado, setApagado] = useState(false);
  const estado = editado ?? guardado;

  useEffect(() => {
    if (editado !== null && !apagado) armazenamento.gravar(editado);
  }, [armazenamento, editado, apagado]);

  const mudar = useCallback(
    (atualizar: (atual: T) => T) => {
      setApagado(false);
      setEditado((atual) => atualizar(atual ?? guardado));
    },
    [guardado],
  );

  const apagar = useCallback(() => {
    armazenamento.apagar();
    const vazia = armazenamento.vazia();
    lidoAoChegar.current = { chegada: vazia };
    setApagado(true);
    setEditado(armazenamento.interpretar(vazia));
  }, [armazenamento]);

  /** Grava o estado de agora, mesmo sem a pessoa ter mexido neste dado. */
  const gravarAgora = useCallback(() => armazenamento.gravar(estado), [armazenamento, estado]);

  return { estado, guardado, mudar, apagar, gravarAgora };
}
