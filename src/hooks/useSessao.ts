'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { assinarSessao, lerSessaoBruta, lerSessaoDe, sessaoExpirou, type Sessao } from '../lib/sessao';

const SEM_SESSAO = () => null;
const NAO_EXPIROU = () => false;
const NAO_CONHECIDA = () => false;
const CONHECIDA = () => true;
// A sessão só muda por gravarSessao/apagarSessao; "conhecida" não muda depois de o navegador ler: não há o que assinar.
const semAssinatura = () => () => undefined;

/**
 * A sessão do Tools (`tools-auth`) e se ela acabou por um `401`. No servidor e na primeira pintura não há
 * sessão; o navegador a lê logo em seguida. Um `tools-auth` quebrado ou incompleto vale como sem sessão.
 *
 * `conhecida` é falso no servidor e na pintura da hidratação, e verdadeiro desde a primeira pintura de quem só
 * roda no navegador: nesses dois primeiros casos `sessao` ser `null` não diz que a pessoa não tem sessão. Quem age
 * por não haver sessão (chamar a API pública, gravar um id anônimo, mostrar o que é de quem não entrou) espera
 * `conhecida`.
 */
export function useSessao(): { sessao: Sessao | null; expirada: boolean; conhecida: boolean } {
  const bruta = useSyncExternalStore(assinarSessao, lerSessaoBruta, SEM_SESSAO);
  const expirada = useSyncExternalStore(assinarSessao, sessaoExpirou, NAO_EXPIROU);
  const conhecida = useSyncExternalStore(semAssinatura, CONHECIDA, NAO_CONHECIDA);
  const sessao = useMemo(() => lerSessaoDe(bruta), [bruta]);
  return { sessao, expirada, conhecida };
}
