/** Leva o navegador a outro endereço. Fica aqui para os testes trocarem a navegação. */
export function irPara(url: string): void {
  window.location.assign(url);
}
