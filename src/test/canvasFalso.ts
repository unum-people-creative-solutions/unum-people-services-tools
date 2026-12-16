// Dublês do canvas e da abertura de imagem para o removedor de fundo: o jsdom não desenha nem abre imagens.
//
// - `Image`: abre o que foi registrado para o `src` (arquivo por `URL.createObjectURL`, máscara por data URL).
// - `HTMLCanvasElement.getContext('2d')`: um contexto que guarda cada desenho e o estado na hora dele, e que
//   devolve em `getImageData` os pixels que esses desenhos dariam (amostragem do vizinho mais próximo).
// - `HTMLCanvasElement.toBlob`: um Blob do tipo pedido, com o tamanho da fila `tamanhosDosBlobs` (ou 1000).
import { vi } from 'vitest';

export type Pixel = [number, number, number, number];

/** Uma imagem de mentira: o tamanho natural e a cor em cada ponto (u, v em [0, 1)). */
export interface ImagemFalsa {
  largura: number;
  altura: number;
  pixel: (u: number, v: number) => Pixel;
}

export const corSolida =
  (cor: Pixel) =>
  (): Pixel =>
    cor;

/** A máscara de mentira: um tom de cinza em cada ponto. */
export function mascaraFalsa(largura: number, altura: number, valor: (u: number, v: number) => number): ImagemFalsa {
  return {
    largura,
    altura,
    pixel: (u, v) => {
      const m = valor(u, v);
      return [m, m, m, 255];
    },
  };
}

export interface Desenho {
  fonte: CanvasImageSource;
  falsa: ImagemFalsa | undefined;
  x: number;
  y: number;
  largura: number;
  altura: number;
  suavizacao: boolean;
  qualidade: ImageSmoothingQuality;
}

export interface Preenchimento {
  cor: string;
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface Codificacao {
  canvas: HTMLCanvasElement;
  largura: number;
  altura: number;
  tipo: string;
  qualidade: number | undefined;
  blob: Blob;
}

const imagensPorSrc = new Map<string, ImagemFalsa | 'falha'>();
const imagensPorArquivo = new WeakMap<Blob, ImagemFalsa | 'falha'>();
const contextos = new WeakMap<HTMLCanvasElement, ContextoFalso>();

export const registro = {
  /** Todo contexto criado, na ordem. */
  contextos: [] as ContextoFalso[],
  codificacoes: [] as Codificacao[],
  /** Tamanho em bytes de cada `toBlob`, na ordem; vazia, 1000. */
  tamanhosDosBlobs: [] as number[],
  urls: [] as string[],
  /** O Blob ou arquivo de cada URL criada. */
  objetos: new Map<string, Blob>(),
  revogadas: [] as string[],
};

function corDoTexto(cor: string): Pixel {
  const hex = /^#([0-9a-f]{6})$/i.exec(cor);
  if (!hex) throw new Error(`cor de teste não suportada: ${cor}`);
  const n = parseInt(hex[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

export class ContextoFalso {
  imageSmoothingEnabled = true;
  imageSmoothingQuality: ImageSmoothingQuality = 'low';
  fillStyle: string | CanvasGradient | CanvasPattern = '#000000';
  desenhos: Desenho[] = [];
  preenchimentos: Preenchimento[] = [];
  /** O que `putImageData` gravou por último. */
  colocados: ImageData[] = [];
  private operacoes: Array<{ tipo: 'desenho'; d: Desenho } | { tipo: 'preenchimento'; p: Preenchimento }> = [];

  constructor(readonly canvas: HTMLCanvasElement) {}

  drawImage(fonte: CanvasImageSource, x: number, y: number, largura?: number, altura?: number): void {
    const falsa = (fonte as unknown as { falsa?: ImagemFalsa }).falsa;
    const d: Desenho = {
      fonte,
      falsa,
      x,
      y,
      largura: largura ?? falsa?.largura ?? 0,
      altura: altura ?? falsa?.altura ?? 0,
      suavizacao: this.imageSmoothingEnabled,
      qualidade: this.imageSmoothingQuality,
    };
    this.desenhos.push(d);
    this.operacoes.push({ tipo: 'desenho', d });
  }

  fillRect(x: number, y: number, largura: number, altura: number): void {
    const p = { cor: String(this.fillStyle), x, y, largura, altura };
    this.preenchimentos.push(p);
    this.operacoes.push({ tipo: 'preenchimento', p });
  }

  clearRect(): void {
    this.operacoes = [];
    this.colocados = [];
  }

  createImageData(largura: number, altura: number): ImageData {
    return { data: new Uint8ClampedArray(largura * altura * 4), width: largura, height: altura, colorSpace: 'srgb' } as ImageData;
  }

  putImageData(dados: ImageData): void {
    this.colocados.push(dados);
  }

  /** Os pixels que os desenhos dariam (só o retângulo inteiro do canvas, que é o que o código pede). */
  getImageData(x: number, y: number, largura: number, altura: number): ImageData {
    if (x !== 0 || y !== 0) throw new Error('getImageData de teste só lê a partir de (0, 0)');
    const data = new Uint8ClampedArray(largura * altura * 4);
    const ultimo = this.colocados[this.colocados.length - 1];
    if (ultimo) {
      data.set(ultimo.data.subarray(0, data.length));
      return { data, width: largura, height: altura, colorSpace: 'srgb' } as ImageData;
    }
    for (const op of this.operacoes) {
      if (op.tipo === 'preenchimento') {
        const [r, g, b, a] = corDoTexto(op.p.cor);
        for (let i = 0; i < data.length; i += 4) {
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = a;
        }
        continue;
      }
      const { falsa, x: dx, y: dy, largura: dl, altura: da } = op.d;
      if (!falsa) continue;
      for (let py = 0; py < altura; py++) {
        const v = (py + 0.5 - dy) / da;
        if (v < 0 || v >= 1) continue;
        for (let px = 0; px < largura; px++) {
          const u = (px + 0.5 - dx) / dl;
          if (u < 0 || u >= 1) continue;
          const [r, g, b, a] = falsa.pixel(u, v);
          const i = (py * largura + px) * 4;
          // "source-over": a imagem por cima do que já estava
          const fa = a / 255;
          const ba = data[i + 3] / 255;
          const oa = fa + ba * (1 - fa);
          if (oa === 0) continue;
          data[i] = Math.round((r * fa + data[i] * ba * (1 - fa)) / oa);
          data[i + 1] = Math.round((g * fa + data[i + 1] * ba * (1 - fa)) / oa);
          data[i + 2] = Math.round((b * fa + data[i + 2] * ba * (1 - fa)) / oa);
          data[i + 3] = Math.round(oa * 255);
        }
      }
    }
    return { data, width: largura, height: altura, colorSpace: 'srgb' } as ImageData;
  }
}

/** O contexto de mentira de um canvas (criado no primeiro `getContext`). */
export function contextoDe(canvas: HTMLCanvasElement): ContextoFalso {
  let ctx = contextos.get(canvas);
  if (!ctx) {
    ctx = new ContextoFalso(canvas);
    contextos.set(canvas, ctx);
    registro.contextos.push(ctx);
  }
  return ctx;
}

class ImagemDeTeste {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 0;
  naturalHeight = 0;
  falsa: ImagemFalsa | undefined;
  private atual = '';

  get width() {
    return this.naturalWidth;
  }
  get height() {
    return this.naturalHeight;
  }
  get src() {
    return this.atual;
  }
  set src(valor: string) {
    this.atual = valor;
    const registrada = imagensPorSrc.get(valor);
    void Promise.resolve().then(() => {
      if (registrada === undefined || registrada === 'falha') {
        this.onerror?.();
        return;
      }
      this.falsa = registrada;
      this.naturalWidth = registrada.largura;
      this.naturalHeight = registrada.altura;
      this.onload?.();
    });
  }
}

/** Um arquivo escolhido pela pessoa, que abre com a imagem dada (ou não abre, com `'falha'`). */
export function arquivoDeImagem(
  nome: string,
  imagem: ImagemFalsa | 'falha',
  { tipo = 'image/jpeg', tamanho = 1000 }: { tipo?: string; tamanho?: number } = {},
): File {
  const arquivo = new File(['x'], nome, { type: tipo });
  Object.defineProperty(arquivo, 'size', { value: tamanho });
  imagensPorArquivo.set(arquivo, imagem);
  return arquivo;
}

/** A máscara que a API devolve em base64: abre como a imagem dada. */
export function registrarMascara(base64: string, imagem: ImagemFalsa): void {
  imagensPorSrc.set(`data:image/png;base64,${base64}`, imagem);
}

/** Liga os dublês. Chame em `beforeEach`; `desligarCanvasFalso` em `afterEach`. */
export function ligarCanvasFalso(): void {
  registro.contextos = [];
  registro.codificacoes = [];
  registro.tamanhosDosBlobs = [];
  registro.urls = [];
  registro.objetos = new Map();
  registro.revogadas = [];
  vi.stubGlobal('Image', ImagemDeTeste);
  let n = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
    n += 1;
    const url = `blob:https://tools.unumpeople.com.br/teste-${n}`;
    const imagem = imagensPorArquivo.get(obj as Blob);
    if (imagem !== undefined) imagensPorSrc.set(url, imagem);
    registro.urls.push(url);
    registro.objetos.set(url, obj as Blob);
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url: string) => {
    registro.revogadas.push(url);
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return contextoDe(this) as unknown as CanvasRenderingContext2D;
  } as unknown as HTMLCanvasElement['getContext']);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    pronto: BlobCallback,
    tipo?: string,
    qualidade?: number,
  ) {
    const tamanho = registro.tamanhosDosBlobs.shift() ?? 1000;
    const blob = new Blob([new Uint8Array(tamanho)], { type: tipo ?? 'image/png' });
    registro.codificacoes.push({
      canvas: this,
      largura: this.width,
      altura: this.height,
      tipo: tipo ?? 'image/png',
      qualidade,
      blob,
    });
    void Promise.resolve().then(() => pronto(blob));
  });
}

export function desligarCanvasFalso(): void {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  imagensPorSrc.clear();
}

/** O pixel (x, y) de um ImageData. */
export function pixelDe(dados: ImageData, x: number, y: number): Pixel {
  const i = (y * dados.width + x) * 4;
  return [dados.data[i], dados.data[i + 1], dados.data[i + 2], dados.data[i + 3]];
}
