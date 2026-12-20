/**
 * A primeira letra do primeiro nome e a do último, em maiúsculas: "Ana Paula de Souza" → "AS",
 * "ana" → "A". Letra acentuada escrita em duas partes (E + acento) conta como uma.
 */
export function iniciais(nome: string): string {
  const partes = nome.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '';
  const primeira = (parte: string) => Array.from(parte)[0];
  const letras = partes.length === 1 ? primeira(partes[0]) : primeira(partes[0]) + primeira(partes[partes.length - 1]);
  return letras.toLocaleUpperCase('pt-BR');
}
