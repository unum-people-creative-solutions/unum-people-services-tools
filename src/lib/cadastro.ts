/** Os campos que a tela confere e que a API pode recusar pelo nome (`campo` do `400`). */
export type Campo = 'nome' | 'email' | 'aceite_termo' | 'turnstile_token';

/** O aviso de cada campo, na tela ou vindo da API: a mesma frase (S1 AC 2 e AC 5). */
export const AVISOS: Record<Campo, string> = {
  nome: 'Dê um nome de 2 a 60 caracteres.',
  email: 'Informe um e-mail válido.',
  aceite_termo: 'Aceite os termos de uso para criar a conta.',
  turnstile_token: 'Confirme que você não é um robô.',
};

export const MENSAGENS = {
  emailJaTemConta: 'Esse e-mail já tem conta na Unum. Entre com ele.',
  limite: 'Muitos cadastros hoje. Tente amanhã.',
  robo: 'Não foi possível confirmar que você não é um robô. Tente de novo.',
  fechado: 'O cadastro no Tools ainda não está aberto.',
  falha: 'Não foi possível criar a sua conta. Tente de novo.',
} as const;

const LIMITE_DO_NOME = { min: 2, max: 60 };
const FORMATO_DO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type DadosDoCadastro = {
  nome: string;
  email: string;
  aceite: boolean;
  turnstile: string;
};

/** O nome, sem os espaços das pontas, de 2 a 60 caracteres (pontos de código, como a API conta). */
function nomeTemTamanhoValido(valor: string): boolean {
  const tamanho = Array.from(valor.trim()).length;
  return tamanho >= LIMITE_DO_NOME.min && tamanho <= LIMITE_DO_NOME.max;
}

/** Um e-mail de forma `a@b.c`, sem espaços: a conferência de verdade é da API. */
function emailTemFormatoValido(valor: string): boolean {
  return FORMATO_DO_EMAIL.test(valor.trim());
}

/** Um aviso por campo errado; vazio quando os campos estão certos. */
export function validarCadastro(dados: DadosDoCadastro): Partial<Record<Campo, string>> {
  const avisos: Partial<Record<Campo, string>> = {};
  if (!nomeTemTamanhoValido(dados.nome)) avisos.nome = AVISOS.nome;
  if (!emailTemFormatoValido(dados.email)) avisos.email = AVISOS.email;
  if (!dados.aceite) avisos.aceite_termo = AVISOS.aceite_termo;
  if (dados.turnstile === '') avisos.turnstile_token = AVISOS.turnstile_token;
  return avisos;
}

export function ehCampo(valor: unknown): valor is Campo {
  return typeof valor === 'string' && Object.hasOwn(AVISOS, valor);
}

function leitura(corpo: unknown): { error?: unknown; campo?: unknown } {
  return typeof corpo === 'object' && corpo !== null ? corpo : {};
}

/**
 * A mensagem de cada recusa da API. `status` é `null` quando a chamada falhou antes de haver resposta
 * (rede). O que a API não nomeia cai na mensagem de falha.
 */
export function mensagemDaRecusa(status: number | null, corpo?: unknown): string {
  const { error, campo } = leitura(corpo);
  if (status === 409 && error === 'email_ja_tem_conta') return MENSAGENS.emailJaTemConta;
  if (status === 429) return MENSAGENS.limite;
  if (status === 403) return MENSAGENS.robo;
  if (status === 400 && ehCampo(campo)) return AVISOS[campo];
  if (status === 404 && error === 'recurso_desligado') return MENSAGENS.fechado;
  return MENSAGENS.falha;
}
