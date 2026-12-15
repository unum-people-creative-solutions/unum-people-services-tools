/** Login pelo Hosted UI do Cognito com PKCE (S256), sem biblioteca (door 1). */

const REDIRECT_URI = 'https://tools.unumpeople.com.br/auth/callback';
const LOGOUT_URI = 'https://tools.unumpeople.com.br/';

// Lidas na hora do uso, não na importação: o build roda sem as variáveis.
/** O domínio do Hosted UI, sem barra no fim e com `https://` (o valor pode vir só como `auth.unumpeople.com.br`). */
function dominio(): string {
  const valor = (process.env.NEXT_PUBLIC_COGNITO_HOSTED_UI_DOMAIN ?? '').replace(/\/+$/, '');
  return valor === '' || /^https?:\/\//.test(valor) ? valor : `https://${valor}`;
}

function cliente(): string {
  return process.env.NEXT_PUBLIC_COGNITO_TOOLS_CLIENT_ID ?? '';
}

function base64url(bytes: Uint8Array): string {
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function aleatorio(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export const gerarVerificador = aleatorio;
export const gerarState = aleatorio;

export async function desafioS256(verificador: string): Promise<string> {
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador));
  return base64url(new Uint8Array(resumo));
}

export function urlAutorizacao({ desafio, state }: { desafio: string; state: string }): string {
  const parametros = new URLSearchParams({
    response_type: 'code',
    scope: 'openid email profile',
    client_id: cliente(),
    redirect_uri: REDIRECT_URI,
    code_challenge: desafio,
    code_challenge_method: 'S256',
    state,
  });
  return `${dominio()}/oauth2/authorize?${parametros.toString()}`;
}

/** Troca o código pelo `id_token`. Falha se a troca é recusada ou a resposta não traz o token. */
export async function trocarCodigo({ code, verificador }: { code: string; verificador: string }): Promise<{ idToken: string }> {
  const resposta = await fetch(`${dominio()}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: cliente(),
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verificador,
    }).toString(),
  });
  if (!resposta.ok) throw new Error(`troca do código recusada (${resposta.status})`);
  const corpo: unknown = await resposta.json();
  const idToken = corpo && typeof corpo === 'object' ? (corpo as { id_token?: unknown }).id_token : undefined;
  if (typeof idToken !== 'string' || !idToken) throw new Error('resposta sem id_token');
  return { idToken };
}

export function urlSaida(): string {
  const parametros = new URLSearchParams({ client_id: cliente(), logout_uri: LOGOUT_URI });
  return `${dominio()}/logout?${parametros.toString()}`;
}
