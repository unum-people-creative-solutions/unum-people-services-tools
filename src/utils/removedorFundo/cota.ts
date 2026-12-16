// A cota diária do removedor (plano da API `removedor-de-fundo`): quantos recortes restam hoje, em que nível, e
// os textos que a página mostra para cada número e cada nível.

import { chamarApi, chamarPublica } from '../../lib/api';
import type { Acesso } from './recorte';

export type NivelDaCota = 'sem_cadastro' | 'com_cadastro' | 'pagante';

export interface Cota {
  nivel: NivelDaCota;
  limite: number;
  usados: number;
  /** Quantos recortes ainda saem hoje. A API conta; a página só mostra. */
  restantes: number;
}

export function ehNivelDaCota(valor: unknown): valor is NivelDaCota {
  return valor === 'sem_cadastro' || valor === 'com_cadastro' || valor === 'pagante';
}

/** `GET .../recortes/cota`: a pública leva o `visitante_id`; a de `/me` leva a sessão e a conta ativa. */
export async function consultarCota(acesso: Acesso): Promise<Cota> {
  const lida = acesso.sessao
    ? await chamarApi<Partial<Cota>>('/me/tools/recortes/cota')
    : await chamarPublica<Partial<Cota>>(
        `/public/tools/recortes/cota?visitante_id=${encodeURIComponent(acesso.visitanteId)}`,
      );
  const { nivel, limite, usados, restantes } = lida ?? {};
  if (!ehNivelDaCota(nivel) || !Number.isInteger(restantes) || (restantes as number) < 0) {
    throw new Error('cota inválida');
  }
  return { nivel, limite: Number(limite), usados: Number(usados), restantes: restantes as number };
}

export function textoDoContador(restantes: number): string {
  if (restantes <= 0) return 'Você já usou todos os recortes de hoje.';
  return `Hoje você ainda pode tirar o fundo de ${restantes} ${restantes === 1 ? 'imagem' : 'imagens'}.`;
}

/** O aviso de quando o limite do dia acabou, por nível. */
export const AVISO_DO_LIMITE: Record<NivelDaCota, string> = {
  sem_cadastro:
    'Você já usou os 2 recortes de hoje. Crie sua conta grátis e tire o fundo de até 6 imagens por dia.',
  com_cadastro:
    'Você já usou os 6 recortes de hoje. Assinantes da Unum People tiram o fundo de até 60 imagens por dia.',
  pagante: 'Você já usou os 60 recortes de hoje. Volte amanhã.',
};

export const LINK_DOS_PLANOS =
  'https://unumpeople.app/?utm_source=tools&utm_medium=limite&utm_campaign=removedor-fundo';
