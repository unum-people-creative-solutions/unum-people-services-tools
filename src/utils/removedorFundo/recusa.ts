// O que a página diz quando o `POST` do recorte é recusado: a mensagem de cada caso do plano, ou o aviso do nível
// no `429 limite_diario`. Um código fora da lista não tem mensagem própria: a página mostra a falha comum.

import { ehNivelDaCota, type NivelDaCota } from './cota';
import type { FalhaDoRecorte } from './recorte';

export type Recusa = { tipo: 'mensagem'; texto: string } | { tipo: 'limite'; nivel: NivelDaCota };

const MENSAGEM_DO_CASO: Record<string, string> = {
  '429 limite_da_rede': 'Muitos recortes feitos desta rede hoje. Entre com a sua conta para continuar.',
  '429 teto_geral': 'O removedor atingiu o limite de hoje. Volte amanhã.',
  '409 recorte_em_andamento': 'Espere o recorte anterior terminar.',
  '403 verificacao_falhou': 'Não foi possível confirmar que você não é um robô. Tente de novo.',
  '404 recurso_desligado': 'O removedor de fundo volta em breve.',
};

/** `null` quando o caso não está na lista: quem chama mostra a falha comum, com "Tentar de novo". */
export function recusaDoPost(falha: FalhaDoRecorte): Recusa | null {
  if (falha.motivo !== 'recusado') return null;
  if (falha.status === 429 && falha.erro === 'limite_diario') {
    const nivel = (falha.corpo as { nivel?: unknown } | null | undefined)?.nivel;
    return ehNivelDaCota(nivel) ? { tipo: 'limite', nivel } : null;
  }
  const texto = MENSAGEM_DO_CASO[`${falha.status} ${falha.erro}`];
  return texto ? { tipo: 'mensagem', texto } : null;
}

export const MENSAGEM_DO_SEM_OBJETO =
  'Não encontramos nada para recortar nessa imagem. Tente uma foto com o objeto mais visível.';
