// O texto do PDF vai em WinAnsi, a codificação da Helvetica do próprio PDF (door 4). O caractere que ela não
// tem (emoji, ideograma, seta) sai do texto; o resto do texto fica como estava.

/** De 0x80 a 0x9F o WinAnsi não segue o Latin-1: estes são os caracteres dessa faixa. */
const DE_0X80_A_0X9F = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';

function existeEmWinAnsi(codigo: number): boolean {
  if ((codigo >= 0x20 && codigo <= 0x7e) || (codigo >= 0xa0 && codigo <= 0xff)) return true;
  return DE_0X80_A_0X9F.includes(String.fromCodePoint(codigo));
}

/** O texto só com o que o WinAnsi tem. A quebra de linha fica (o layout a usa) e a tabulação vira espaço. */
export function paraWinAnsi(texto: string): string {
  let limpo = '';
  for (const letra of texto) {
    const codigo = letra.codePointAt(0)!;
    if (letra === '\n') limpo += '\n';
    else if (letra === '\t') limpo += ' ';
    else if (existeEmWinAnsi(codigo)) limpo += letra;
  }
  return limpo;
}
