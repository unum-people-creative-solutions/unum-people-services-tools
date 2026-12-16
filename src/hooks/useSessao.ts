'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { assinarSessao, lerSessaoBruta, lerSessaoDe, sessaoExpirou, type Sessao } from '../lib/sessao';

const SEM_SESSAO = () => null;
const NAO_EXPIROU = () => false;

/**
 * A sessão do Tools (`tools-auth`) e se ela acabou por um `401`. No servidor e na primeira pintura não há
 * sessão; o navegador a lê logo em seguida. Um `tools-auth` quebrado ou incompleto vale como sem sessão.
 */
export function useSessao(): { sessao: Sessao | null; expirada: boolean } {
  const bruta = useSyncExternalStore(assinarSessao, lerSessaoBruta, SEM_SESSAO);
  const expirada = useSyncExternalStore(assinarSessao, sessaoExpirou, NAO_EXPIROU);
  const sessao = useMemo(() => lerSessaoDe(bruta), [bruta]);
  return { sessao, expirada };
}
