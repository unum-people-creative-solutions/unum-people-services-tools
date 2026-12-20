// Ler, gravar e apagar uma chave do `localStorage`. Toda chamada fica dentro de try/catch: armazenamento
// bloqueado (modo privado) ou cheio não pode derrubar a tela. Mesmo padrão de `utils/assinatura/armazenamento.ts`.

/** O texto guardado, ou `null` se não há ou o navegador não deixa ler. */
export function lerTexto(chave: string): string | null {
  try {
    return window.localStorage.getItem(chave);
  } catch {
    return null;
  }
}

export function gravarTexto(chave: string, texto: string): void {
  try {
    window.localStorage.setItem(chave, texto);
  } catch {
    // Cota cheia ou armazenamento bloqueado: a pessoa segue usando a página, só não volta com os dados.
  }
}

export function apagarTexto(chave: string): void {
  try {
    window.localStorage.removeItem(chave);
  } catch {
    // ver `gravarTexto`
  }
}

export const ehObjeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

/** O JSON do texto, ou `undefined` se o texto não existe ou está quebrado. */
export function lerJson(texto: string | null): unknown {
  if (!texto) return undefined;
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
}

export const textoOuVazio = (valor: unknown): string => (typeof valor === 'string' ? valor : '');
