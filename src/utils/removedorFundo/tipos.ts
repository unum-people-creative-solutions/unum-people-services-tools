// Os tipos de imagem e as escolhas de fundo do removedor de fundo (decisões 5 e 7 do dono, 14/12).

export type TipoDaImagem = 'produto' | 'logo' | 'pessoa' | 'outro';

/** Na ordem da tela. */
export const TIPOS_DA_IMAGEM: ReadonlyArray<{ id: TipoDaImagem; nome: string }> = [
  { id: 'produto', nome: 'Produto' },
  { id: 'logo', nome: 'Logo' },
  { id: 'pessoa', nome: 'Pessoa' },
  { id: 'outro', nome: 'Outro' },
];

export const TIPO_PADRAO: TipoDaImagem = 'produto';

export function ehTipoDaImagem(valor: unknown): valor is TipoDaImagem {
  return TIPOS_DA_IMAGEM.some((t) => t.id === valor);
}

export type EscolhaDoFundo = 'transparente' | 'branco' | 'cor';

/** Na ordem da tela. */
export const FUNDOS: ReadonlyArray<{ id: EscolhaDoFundo; nome: string }> = [
  { id: 'transparente', nome: 'Transparente' },
  { id: 'branco', nome: 'Branco' },
  { id: 'cor', nome: 'Cor' },
];
