/**
 * O ponto de entrada do login único da Unum.
 *
 * Por enquanto leva à página `/entrar`; a slice S2 troca o corpo pelo `authorize` do Hosted UI do Cognito
 * (PKCE S256, door 1) sem mudar quem chama.
 */
export function iniciarLogin(): void {
  window.location.assign('/entrar');
}
