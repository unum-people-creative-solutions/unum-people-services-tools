// Só para testes: lê um PNG de 8 bits por canal (RGBA ou RGB), sem entrelaçamento, e escreve um RGBA, com o zlib do Node.
import { crc32, deflateSync, inflateSync } from 'node:zlib';

export interface PngLido {
  largura: number;
  altura: number;
  /** RGBA do pixel (x, y); RGB vira RGBA com alfa 255. */
  pixel(x: number, y: number): [number, number, number, number];
}

const ASSINATURA = [137, 80, 78, 71, 13, 10, 26, 10];

/** Largura e altura do cabeçalho IHDR, sem descomprimir nada. */
export function tamanhoDoPng(bytes: Uint8Array): { largura: number; altura: number } {
  if (!ASSINATURA.every((b, i) => bytes[i] === b)) throw new Error('não é PNG');
  const dados = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR') throw new Error('PNG sem IHDR');
  return { largura: dados.getUint32(16), altura: dados.getUint32(20) };
}

export function lerPng(bytes: Uint8Array): PngLido {
  const { largura, altura } = tamanhoDoPng(bytes);
  const profundidade = bytes[24];
  const tipoDeCor = bytes[25];
  const entrelacado = bytes[28];
  if (profundidade !== 8 || (tipoDeCor !== 6 && tipoDeCor !== 2) || entrelacado !== 0) {
    throw new Error(`PNG não suportado: profundidade ${profundidade}, cor ${tipoDeCor}, entrelaçado ${entrelacado}`);
  }
  const canais = tipoDeCor === 6 ? 4 : 3;

  const dados = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const partes: Uint8Array[] = [];
  for (let pos = 8; pos < bytes.length; ) {
    const tamanho = dados.getUint32(pos);
    const tipo = String.fromCharCode(...bytes.slice(pos + 4, pos + 8));
    if (tipo === 'IDAT') partes.push(bytes.slice(pos + 8, pos + 8 + tamanho));
    pos += 12 + tamanho;
  }
  const cru = inflateSync(Buffer.concat(partes));

  const porLinha = largura * canais;
  const pixels = new Uint8Array(altura * porLinha);
  for (let y = 0; y < altura; y++) {
    const filtro = cru[y * (porLinha + 1)];
    for (let i = 0; i < porLinha; i++) {
      const x = cru[y * (porLinha + 1) + 1 + i];
      const a = i >= canais ? pixels[y * porLinha + i - canais] : 0;
      const b = y > 0 ? pixels[(y - 1) * porLinha + i] : 0;
      const c = y > 0 && i >= canais ? pixels[(y - 1) * porLinha + i - canais] : 0;
      let valor: number;
      if (filtro === 0) valor = x;
      else if (filtro === 1) valor = x + a;
      else if (filtro === 2) valor = x + b;
      else if (filtro === 3) valor = x + Math.floor((a + b) / 2);
      else if (filtro === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        valor = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      } else throw new Error(`filtro ${filtro} desconhecido`);
      pixels[y * porLinha + i] = valor & 0xff;
    }
  }

  return {
    largura,
    altura,
    pixel(x, y) {
      const i = y * porLinha + x * canais;
      return [pixels[i], pixels[i + 1], pixels[i + 2], canais === 4 ? pixels[i + 3] : 255];
    },
  };
}

const blocoDoPng = (tipo: string, dados: Uint8Array): Buffer => {
  const corpo = Buffer.concat([Buffer.from(tipo, 'latin1'), Buffer.from(dados)]);
  const cabeca = Buffer.alloc(4);
  cabeca.writeUInt32BE(dados.length);
  const fim = Buffer.alloc(4);
  fim.writeUInt32BE(crc32(corpo));
  return Buffer.concat([cabeca, corpo, fim]);
};

/** Um PNG RGBA de 8 bits de verdade, com o pixel (x, y) dado pela função: para provar imagens com transparência. */
export function pngRgba(largura: number, altura: number, pixel: (x: number, y: number) => [number, number, number, number]): Uint8Array {
  const cru = Buffer.alloc(altura * (largura * 4 + 1));
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) cru.set(pixel(x, y), y * (largura * 4 + 1) + 1 + x * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return new Uint8Array(
    Buffer.concat([Buffer.from(ASSINATURA), blocoDoPng('IHDR', ihdr), blocoDoPng('IDAT', deflateSync(cru)), blocoDoPng('IEND', new Uint8Array())]),
  );
}
