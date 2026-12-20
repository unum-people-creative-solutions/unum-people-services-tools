// Copiar a assinatura para a área de transferência (S2 AC 1 e 2). Tudo no navegador.

export interface ParaCopiar {
  /** O HTML do door 2: vai como `text/html`. */
  html: string;
  /** O texto puro: vai como `text/plain`. */
  texto: string;
  /** A assinatura na prévia: é o que se seleciona quando a cópia moderna não funciona. */
  alvo: HTMLElement | null;
}

/** Cópia que cola com formatação: `navigator.clipboard.write` com o HTML e o texto puro. */
async function copiarPelaAreaDeTransferencia({ html, texto }: ParaCopiar): Promise<void> {
  if (typeof ClipboardItem === 'undefined' || typeof navigator === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('sem ClipboardItem');
  }
  const item = new ClipboardItem({
    'text/html': new Blob([html], { type: 'text/html' }),
    'text/plain': new Blob([texto], { type: 'text/plain' }),
  });
  await navigator.clipboard.write([item]);
}

/** Cópia de reserva: seleciona a assinatura da prévia e copia a seleção. */
function copiarPelaSelecao(alvo: HTMLElement | null): boolean {
  if (!alvo || typeof document.execCommand !== 'function') return false;
  const selecao = window.getSelection();
  if (!selecao) return false;
  const intervalo = document.createRange();
  intervalo.selectNodeContents(alvo);
  selecao.removeAllRanges();
  selecao.addRange(intervalo);
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  }
}

/** Copia a assinatura. Devolve `false` quando nenhum dos dois caminhos copiou. */
export async function copiarAssinatura(parte: ParaCopiar): Promise<boolean> {
  try {
    await copiarPelaAreaDeTransferencia(parte);
    return true;
  } catch {
    return copiarPelaSelecao(parte.alvo);
  }
}

/** Copia o código HTML como texto. Devolve `false` quando o navegador recusa. */
export async function copiarCodigoHtml(html: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(html);
    return true;
  } catch {
    return false;
  }
}
