// Os dados do negócio, guardados no aparelho na chave `tools-negocio:v1` (door 2). A chave é uma só para o
// orçamento e o recibo: quem preenche num gerador encontra preenchido no outro.

import { apagarTexto, ehObjeto, gravarTexto, lerJson, lerTexto, textoOuVazio } from './armazenamento';

export const CHAVE_DO_NEGOCIO = 'tools-negocio:v1';

/** O logo guardado é sempre PNG, reduzido a no máximo 400 px no lado maior. */
export const LADO_MAXIMO_DO_LOGO = 400;
const PREFIXO_DO_LOGO = 'data:image/png;base64,';

export interface Logo {
  dataUrl: string;
  largura: number;
  altura: number;
}

/** `documento` e `telefone` guardam só dígitos. */
export interface Negocio {
  nome: string;
  documento: string;
  telefone: string;
  email: string;
  endereco: string;
  pix: string;
  logo: Logo | null;
}

export const NEGOCIO_PADRAO: Negocio = {
  nome: '',
  documento: '',
  telefone: '',
  email: '',
  endereco: '',
  pix: '',
  logo: null,
};

const medidaDoLogo = (valor: unknown): valor is number =>
  typeof valor === 'number' && Number.isFinite(valor) && valor > 0 && valor <= LADO_MAXIMO_DO_LOGO;

function lerLogoGuardado(valor: unknown): Logo | null {
  if (!ehObjeto(valor)) return null;
  const { dataUrl, largura, altura } = valor;
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(PREFIXO_DO_LOGO)) return null;
  if (!medidaDoLogo(largura) || !medidaDoLogo(altura)) return null;
  return { dataUrl, largura, altura };
}

/** O negócio do texto guardado. O que estiver errado volta ao padrão sozinho; texto quebrado dá o negócio vazio. */
export function lerNegocioDoTexto(texto: string | null): Negocio {
  const guardado = lerJson(texto);
  if (!ehObjeto(guardado)) return NEGOCIO_PADRAO;
  return {
    nome: textoOuVazio(guardado.nome),
    documento: textoOuVazio(guardado.documento),
    telefone: textoOuVazio(guardado.telefone),
    email: textoOuVazio(guardado.email),
    endereco: textoOuVazio(guardado.endereco),
    pix: textoOuVazio(guardado.pix),
    logo: lerLogoGuardado(guardado.logo),
  };
}

export const lerTextoDoNegocio = () => lerTexto(CHAVE_DO_NEGOCIO);

/** Grava só os campos do door 2, na ordem dele. */
export function gravarNegocio({ nome, documento, telefone, email, endereco, pix, logo }: Negocio): void {
  gravarTexto(CHAVE_DO_NEGOCIO, JSON.stringify({ nome, documento, telefone, email, endereco, pix, logo }));
}

export const apagarNegocio = () => apagarTexto(CHAVE_DO_NEGOCIO);
