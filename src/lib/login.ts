import { lerToken } from './jwt';
import { irPara } from './navegar';
import { desafioS256, gerarState, gerarVerificador, trocarCodigo, urlAutorizacao, urlSaida } from './pkce';
import { apagarSessao, gravarSessao, lerSessao } from './sessao';

export const CHAVE_VERIFICADOR = 'tools-pkce-verificador';
export const CHAVE_STATE = 'tools-pkce-state';
export const CHAVE_ORIGEM = 'tools-pkce-origem';

/** As páginas do próprio login: voltar a elas depois de entrar não leva a lugar nenhum. */
const PAGINAS_DO_LOGIN = ['/entrar', '/criar-conta', '/auth/callback'];

/** Só um caminho do próprio site vale como origem; qualquer outra coisa leva a `/`. */
export function origemDoRetorno(origem: string | null): string {
  if (origem === null || !origem.startsWith('/') || origem.startsWith('//')) return '/';
  // barra invertida e caracteres de controle: o navegador os lê como `/` e `//`, e levariam a outro site
  if (/[\\\u0000-\u001f\u007f]/.test(origem)) return '/';
  return origem;
}

function paginaAtual(): string {
  const { pathname, search } = window.location;
  return PAGINAS_DO_LOGIN.includes(pathname) ? '/' : `${pathname}${search}`;
}

/** Guarda o verificador, o state e a página de origem, e leva ao login do Cognito. */
export async function iniciarLogin(): Promise<void> {
  const verificador = gerarVerificador();
  const state = gerarState();
  sessionStorage.setItem(CHAVE_VERIFICADOR, verificador);
  sessionStorage.setItem(CHAVE_STATE, state);
  sessionStorage.setItem(CHAVE_ORIGEM, paginaAtual());
  irPara(urlAutorizacao({ desafio: await desafioS256(verificador), state }));
}

/**
 * Conclui o login no retorno do Cognito e guarda a sessão. O verificador, o state e a origem saem do
 * `sessionStorage` na primeira leitura: o mesmo retorno não vale duas vezes. Devolve a origem para voltar.
 */
export async function concluirLogin({
  code,
  state,
}: {
  code: string | null;
  state: string | null;
}): Promise<{ email: string; idToken: string; origem: string }> {
  const verificador = sessionStorage.getItem(CHAVE_VERIFICADOR);
  const esperado = sessionStorage.getItem(CHAVE_STATE);
  const origem = origemDoRetorno(sessionStorage.getItem(CHAVE_ORIGEM));
  sessionStorage.removeItem(CHAVE_VERIFICADOR);
  sessionStorage.removeItem(CHAVE_STATE);
  sessionStorage.removeItem(CHAVE_ORIGEM);

  if (!code || !state || !verificador || !esperado || state !== esperado) {
    throw new Error('retorno do login inválido');
  }
  const { idToken } = await trocarCodigo({ code, verificador });
  const { email } = lerToken(idToken);
  if (!email) throw new Error('id_token sem e-mail');
  // a conta guardada de uma sessão que já existe continua valendo até a escolha da conta, no retorno
  gravarSessao({ email, idToken, tenantId: lerSessao()?.tenantId ?? '' });
  return { email, idToken, origem };
}

/** "Sair": apaga a sessão e passa pelo `/logout` do Cognito. */
export function sair(): void {
  apagarSessao();
  irPara(urlSaida());
}
