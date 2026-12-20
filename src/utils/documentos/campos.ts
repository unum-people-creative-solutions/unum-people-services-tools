// Como o documento e o WhatsApp aparecem no campo e como são guardados: o guardado são só dígitos, e o campo
// mostra o que eles formam (CPF, CNPJ, número de telefone) ou, se não formam nada, os dígitos como estão.

import { formatarTelefone, normalizarCelular } from '../whatsapp';

/** Mais que um CNPJ, para o erro "CPF tem 11 números e CNPJ tem 14." poder aparecer com 15 dígitos. */
const MAXIMO_DE_DIGITOS_DO_DOCUMENTO = 20;
/** Mais que 13 (55 + DDD + celular), para o erro "Tem dígito a mais" poder aparecer. */
const MAXIMO_DE_DIGITOS_DO_TELEFONE = 15;

export const soDigitos = (texto: string, maximo: number): string => texto.replace(/\D/g, '').slice(0, maximo);

export const digitosDoDocumento = (texto: string) => soDigitos(texto, MAXIMO_DE_DIGITOS_DO_DOCUMENTO);
export const digitosDoTelefone = (texto: string) => soDigitos(texto, MAXIMO_DE_DIGITOS_DO_TELEFONE);

/** "123.456.789-09" (11 dígitos), "12.345.678/0001-90" (14); com outra quantidade, os dígitos como estão. */
export function formatarDocumento(digitos: string): string {
  if (/^\d{11}$/.test(digitos)) return digitos.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  if (/^\d{14}$/.test(digitos)) return digitos.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  return digitos;
}

/** "(11) 98765-4321" quando os dígitos formam um número; senão, os dígitos como estão. */
export function formatarWhatsapp(digitos: string): string {
  const nacional = normalizarCelular(digitos);
  return nacional ? formatarTelefone(nacional) : digitos;
}
