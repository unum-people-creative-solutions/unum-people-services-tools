// As 12 cores da assinatura (D8): as 8 do QR e mais 4, todas com contraste de 4,5:1 ou mais com o branco.
// A ordem é a do protótipo (`referencia/prototipo.html`, `CORES`).

import { CORES_DO_QR, type CorDoQr } from '../qr/desenho';

const doQr = (nome: string): CorDoQr => {
  const cor = CORES_DO_QR.find((c) => c.nome === nome);
  if (!cor) throw new Error(`cor ${nome} não está em CORES_DO_QR`);
  return cor;
};

export const CORES_DA_ASSINATURA: readonly CorDoQr[] = [
  doQr('Preto'),
  doQr('Azul-marinho'),
  doQr('Azul'),
  { nome: 'Azul-petróleo', hex: '#0e5e6f' },
  doQr('Roxo'),
  { nome: 'Rosa', hex: '#a3195b' },
  doQr('Vinho'),
  { nome: 'Laranja', hex: '#b23c00' },
  { nome: 'Dourado', hex: '#7a5a00' },
  doQr('Marrom'),
  doQr('Verde'),
  doQr('Grafite'),
];

/** Azul-marinho. */
export const COR_PADRAO = '#0a1c82';

export function ehCorDaAssinatura(cor: unknown): cor is string {
  return typeof cor === 'string' && CORES_DA_ASSINATURA.some((c) => c.hex === cor);
}
