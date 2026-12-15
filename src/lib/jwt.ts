export interface DadosDoToken {
  email: string | null;
  /** `custom:tenant_id`: a conta que o Cognito associou ao login. */
  tenantId: string | null;
}

/** Lê o que o Tools precisa do corpo do id_token. Não confere a assinatura: quem confere é a API. */
export function lerToken(idToken: string): DadosDoToken {
  try {
    const corpo = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(corpo), (c) => c.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const lido = claims && typeof claims === 'object' ? (claims as Record<string, unknown>) : {};
    const texto = (valor: unknown) => (typeof valor === 'string' && valor ? valor : null);
    return { email: texto(lido.email), tenantId: texto(lido['custom:tenant_id']) };
  } catch {
    return { email: null, tenantId: null };
  }
}
