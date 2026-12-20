// O que o gerador de assinatura guarda no aparelho (door 4): os campos como foram digitados, o modelo,
// a cor e a imagem. Toda leitura e escrita fica dentro de try/catch: armazenamento bloqueado ou cheio
// não pode derrubar a tela. Mesmo padrão de `utils/linkWhatsapp/armazenamento.ts`.

import { CAMPOS_VAZIOS, NOMES_DOS_CAMPOS, type Campos } from './campos';
import { COR_PADRAO, ehCorDaAssinatura } from './cores';
import type { Aparencia, Imagem, Modelo } from './html';

export const CHAVE_DA_ASSINATURA = 'tools-assinatura-email:v1';

export interface AssinaturaGuardada extends Aparencia {
  campos: Campos;
}

export const ASSINATURA_PADRAO: AssinaturaGuardada = {
  campos: CAMPOS_VAZIOS,
  modelo: 'classico',
  cor: COR_PADRAO,
  imagem: 'iniciais',
};

const MODELOS: readonly Modelo[] = ['classico', 'empilhado', 'compacto'];
const IMAGENS: readonly Imagem[] = ['iniciais', 'internet', 'nenhuma'];

const ehObjeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

/**
 * O estado guardado no texto, ou `null` se não há nada aproveitável (a página abre vazia). O que
 * estiver errado volta ao padrão sozinho: uma cor fora da lista não apaga os campos.
 */
export function lerAssinaturaDoTexto(texto: string | null): AssinaturaGuardada | null {
  if (!texto) return null;
  let guardado: unknown;
  try {
    guardado = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!ehObjeto(guardado)) return null;

  const campos = ehObjeto(guardado.campos) ? guardado.campos : {};
  return {
    campos: Object.fromEntries(
      NOMES_DOS_CAMPOS.map((c) => [c, typeof campos[c] === 'string' ? campos[c] : '']),
    ) as Campos,
    modelo: MODELOS.includes(guardado.modelo as Modelo) ? (guardado.modelo as Modelo) : ASSINATURA_PADRAO.modelo,
    cor: ehCorDaAssinatura(guardado.cor) ? guardado.cor : ASSINATURA_PADRAO.cor,
    imagem: IMAGENS.includes(guardado.imagem as Imagem) ? (guardado.imagem as Imagem) : ASSINATURA_PADRAO.imagem,
  };
}

/** O texto guardado, ou `null` se não há ou o navegador não deixa ler. */
export function lerTextoDaAssinatura(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_DA_ASSINATURA);
  } catch {
    return null;
  }
}

export function gravarAssinatura({ campos, modelo, cor, imagem }: AssinaturaGuardada): void {
  try {
    window.localStorage.setItem(CHAVE_DA_ASSINATURA, JSON.stringify({ campos, modelo, cor, imagem }));
  } catch {
    // Cota cheia ou armazenamento bloqueado: a pessoa segue usando a página, só não volta com os dados.
  }
}

export function apagarAssinatura(): void {
  try {
    window.localStorage.removeItem(CHAVE_DA_ASSINATURA);
  } catch {
    // ver `gravarAssinatura`
  }
}
