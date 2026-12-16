// Abertura das imagens do removedor de fundo no navegador: a foto escolhida e a máscara que a API devolve.
// O arquivo é lido uma vez só (por uma URL `blob:`); a imagem aberta serve à redução e à composição.

/** 20 MB: 20 971 520 bytes é aceito; um byte a mais, recusado. */
export const LIMITE_DA_IMAGEM = 20 * 1024 * 1024;

export const ERRO_DA_IMAGEM = 'Não conseguimos abrir essa imagem. Use JPG, PNG ou WebP de até 20 MB.';

/** Os tipos que o campo "Escolher imagem" oferece. */
export const TIPOS_ACEITOS = 'image/jpeg,image/png,image/webp';

export class ErroDaImagem extends Error {
  constructor() {
    super(ERRO_DA_IMAGEM);
    this.name = 'ErroDaImagem';
  }
}

/** Uma imagem já aberta, pronta para o canvas, com o tamanho natural. */
export interface ImagemAberta {
  fonte: CanvasImageSource;
  largura: number;
  altura: number;
}

/** A foto escolhida: a imagem aberta e a URL `blob:` da prévia (solte com `URL.revokeObjectURL`). */
export interface FotoAberta extends ImagemAberta {
  url: string;
}

function carregarImagem(src: string): Promise<HTMLImageElement> {
  return new Promise((resolver, rejeitar) => {
    const imagem = new Image();
    imagem.onload = () => resolver(imagem);
    imagem.onerror = () => rejeitar(new ErroDaImagem());
    imagem.src = src;
  });
}

function medidas(imagem: HTMLImageElement): ImagemAberta {
  if (!(imagem.naturalWidth > 0) || !(imagem.naturalHeight > 0)) throw new ErroDaImagem();
  return { fonte: imagem, largura: imagem.naturalWidth, altura: imagem.naturalHeight };
}

/** Abre a foto escolhida. Rejeita com `ErroDaImagem` se passa de 20 MB ou se o navegador não a abre. */
export async function abrirFoto(arquivo: File): Promise<FotoAberta> {
  if (arquivo.size > LIMITE_DA_IMAGEM) throw new ErroDaImagem();
  const url = URL.createObjectURL(arquivo);
  try {
    return { ...medidas(await carregarImagem(url)), url };
  } catch (erro) {
    URL.revokeObjectURL(url);
    throw erro;
  }
}

/** Abre a máscara (PNG em base64) que a API devolve em `pronto`. */
export async function abrirMascara(base64: string): Promise<ImagemAberta> {
  return medidas(await carregarImagem(`data:image/png;base64,${base64}`));
}

/** `canvas.toBlob` como promessa. */
export function paraBlob(canvas: HTMLCanvasElement, tipo: string, qualidade?: number): Promise<Blob> {
  return new Promise((resolver, rejeitar) => {
    canvas.toBlob(
      (blob) => (blob ? resolver(blob) : rejeitar(new Error('O navegador não gerou a imagem.'))),
      tipo,
      qualidade,
    );
  });
}

/** O contexto 2D de um canvas novo com as medidas dadas. */
export function novoCanvas(largura: number, altura: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('O navegador não abriu o canvas.');
  return { canvas, ctx };
}
