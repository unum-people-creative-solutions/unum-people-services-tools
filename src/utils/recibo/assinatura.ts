/** A assinatura desenhada: um PNG de fundo transparente, do tamanho do quadro. Só vive na memória da página (door 2). */
export interface Assinatura {
  /** `data:image/png;base64,...`. */
  dataUrl: string;
  largura: number;
  altura: number;
}
