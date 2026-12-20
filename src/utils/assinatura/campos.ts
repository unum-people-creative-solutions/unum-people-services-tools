// Os campos da assinatura (D10, S1 AC 7): cada um é validado e normalizado aqui, e o que não passa
// fica fora da assinatura com a mensagem para a pessoa. Tudo no navegador.

import { formatarTelefone, linkDoWhatsapp, motivoDoNumero, normalizarCelular } from '../whatsapp';

export const NOMES_DOS_CAMPOS = [
  'nome',
  'cargo',
  'empresa',
  'frase',
  'whatsapp',
  'telefone',
  'email',
  'site',
  'endereco',
  'instagram',
  'facebook',
  'linkedin',
  'tiktok',
  'youtube',
  'imagemUrl',
] as const;

export type NomeDoCampo = (typeof NOMES_DOS_CAMPOS)[number];

/** O que a pessoa digitou, como digitou (door 4). */
export type Campos = Record<NomeDoCampo, string>;

export const CAMPOS_VAZIOS: Campos = Object.fromEntries(NOMES_DOS_CAMPOS.map((c) => [c, ''])) as Campos;

/** Caracteres de cada campo (`maxLength` e o corte de valor vindo de fora). */
export const LIMITES: Record<NomeDoCampo, number> = {
  nome: 60,
  cargo: 60,
  empresa: 60,
  frase: 100,
  whatsapp: 20,
  telefone: 20,
  email: 100,
  site: 100,
  endereco: 120,
  instagram: 100,
  facebook: 100,
  linkedin: 100,
  tiktok: 100,
  youtube: 100,
  imagemUrl: 500,
};

export const MENSAGENS = {
  nome: 'Digite o seu nome.',
  whatsappFixo: 'WhatsApp precisa de celular: DDD e 9 dígitos. Para fixo, use o campo Telefone fixo.',
  email: 'Confira o e-mail. Exemplo: contato@seunegocio.com.br',
  site: 'Confira o endereço do site. Exemplo: seunegocio.com.br',
  instagram: 'Digite o seu usuário do Instagram. Exemplo: @seunegocio',
  tiktok: 'Digite o seu usuário do TikTok. Exemplo: @seunegocio',
  facebook: 'Cole o link da sua página no Facebook. Exemplo: facebook.com/seunegocio',
  linkedin: 'Cole o link do seu perfil no LinkedIn. Exemplo: linkedin.com/in/seunome',
  youtube: 'Cole o link do seu canal no YouTube. Exemplo: youtube.com/@seunegocio',
  imagem: 'Não conseguimos abrir essa imagem. Confira se o endereço começa com https:// e abre só a imagem.',
} as const;

export interface Contato {
  link: string;
  texto: string;
}

/** Os campos que entram na assinatura, já normalizados. Campo ausente = vazio ou inválido. */
export interface Dados {
  nome: string;
  cargo: string;
  empresa: string;
  frase: string;
  endereco: string;
  whatsapp?: Contato;
  telefone?: Contato;
  email?: string;
  site?: Contato;
  instagram?: string;
  facebook?: string;
  linkedin?: string;
  tiktok?: string;
  youtube?: string;
  imagemUrl?: string;
}

export type Erros = Partial<Record<NomeDoCampo, string>>;

type Leitura<T> = { valor: T } | { erro: string } | null;

/** Espaço, aspas e sinais de tag não fazem parte de endereço digitado: quem os tem errou o endereço. */
const CARACTERE_PROIBIDO_NO_ENDERECO = /[\s"'<>`\\]/;

/** `https://` na frente quando não há protocolo; só http e https passam. */
function lerEndereco(texto: string): { link: string; url: URL } | null {
  if (CARACTERE_PROIBIDO_NO_ENDERECO.test(texto)) return null;
  const link = /^https?:\/\//i.test(texto) ? texto : `https://${texto}`;
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password) return null;
  const host = url.hostname;
  if (!host.includes('.') || host.startsWith('.') || host.endsWith('.') || host.includes('..')) return null;
  return { link, url };
}

function lerWhatsapp(texto: string): Leitura<Contato> {
  const nacional = normalizarCelular(texto, { exigirCelular: true });
  if (nacional) return { valor: { link: linkDoWhatsapp(nacional), texto: formatarTelefone(nacional) } };
  // Um fixo que valeria no campo de telefone: o motivo de não servir aqui é ser fixo.
  if (normalizarCelular(texto)) return { erro: MENSAGENS.whatsappFixo };
  return { erro: motivoDoNumero(texto) ?? MENSAGENS.whatsappFixo };
}

function lerTelefone(texto: string): Leitura<Contato> {
  const nacional = normalizarCelular(texto);
  if (nacional) return { valor: { link: `tel:+55${nacional}`, texto: formatarTelefone(nacional) } };
  return { erro: motivoDoNumero(texto) ?? 'Confira o número.' };
}

const EMAIL = /^[^\s@"<>]+@(?:[^\s@"<>.]+\.)+[^\s@"<>.]+$/;

function lerEmail(texto: string): Leitura<string> {
  return EMAIL.test(texto) ? { valor: texto } : { erro: MENSAGENS.email };
}

function lerSite(texto: string): Leitura<Contato> {
  const endereco = lerEndereco(texto);
  if (!endereco) return { erro: MENSAGENS.site };
  return {
    valor: { link: endereco.link, texto: endereco.link.replace(/^https?:\/\//i, '').replace(/\/$/, '') },
  };
}

/**
 * Usuário de rede que aceita "@usuario", "usuario" ou o link do perfil (`hosts`). Um link de outro
 * endereço não é usuário.
 */
function lerUsuario(texto: string, hosts: readonly string[], valido: RegExp): string | null {
  const semProtocolo = texto.replace(/^https?:\/\//i, '');
  const temProtocolo = semProtocolo !== texto;
  const barra = semProtocolo.indexOf('/');
  const host = (barra === -1 ? semProtocolo : semProtocolo.slice(0, barra)).toLowerCase();
  let usuario: string;
  if (hosts.includes(host)) {
    if (barra === -1) return null;
    usuario = semProtocolo.slice(barra + 1).split(/[/?#]/)[0];
  } else {
    if (temProtocolo) return null;
    usuario = semProtocolo;
  }
  usuario = usuario.replace(/^@/, '');
  return valido.test(usuario) ? usuario : null;
}

function lerInstagram(texto: string): Leitura<string> {
  const usuario = lerUsuario(texto, ['instagram.com', 'www.instagram.com', 'm.instagram.com'], /^[A-Za-z0-9._]{1,30}$/);
  return usuario ? { valor: `https://instagram.com/${usuario}` } : { erro: MENSAGENS.instagram };
}

function lerTiktok(texto: string): Leitura<string> {
  const usuario = lerUsuario(texto, ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'], /^[A-Za-z0-9._]{2,24}$/);
  return usuario ? { valor: `https://www.tiktok.com/@${usuario}` } : { erro: MENSAGENS.tiktok };
}

/** Link de perfil: um dos `hosts`, com caminho depois da barra. */
function lerPerfil(texto: string, hosts: readonly string[], erro: string): Leitura<string> {
  const endereco = lerEndereco(texto);
  if (!endereco || !hosts.includes(endereco.url.hostname) || endereco.url.pathname.replace(/\/+$/, '') === '') {
    return { erro };
  }
  return { valor: endereco.link };
}

function lerImagem(texto: string): Leitura<string> {
  if (!/^https:\/\//i.test(texto)) return { erro: MENSAGENS.imagem };
  const endereco = lerEndereco(texto);
  return endereco && endereco.url.protocol === 'https:' ? { valor: endereco.link } : { erro: MENSAGENS.imagem };
}

const LEITORES = {
  whatsapp: lerWhatsapp,
  telefone: lerTelefone,
  email: lerEmail,
  site: lerSite,
  instagram: lerInstagram,
  tiktok: lerTiktok,
  facebook: (t: string) => lerPerfil(t, ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com'], MENSAGENS.facebook),
  linkedin: (t: string) => lerPerfil(t, ['linkedin.com', 'www.linkedin.com', 'br.linkedin.com'], MENSAGENS.linkedin),
  youtube: (t: string) =>
    lerPerfil(t, ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'], MENSAGENS.youtube),
  imagemUrl: lerImagem,
} satisfies Partial<Record<NomeDoCampo, (texto: string) => Leitura<unknown>>>;

/** O valor sem espaço nas pontas e dentro do limite do campo. */
const limpo = (campos: Campos, campo: NomeDoCampo) => String(campos[campo] ?? '').slice(0, LIMITES[campo]).trim();

/**
 * Valida e normaliza todos os campos. Vazio não é erro, só o nome é obrigatório; o campo com erro
 * não vai para `dados`.
 */
export function validarCampos(campos: Campos): { dados: Dados; erros: Erros } {
  const erros: Erros = {};
  const dados: Dados = {
    nome: limpo(campos, 'nome'),
    cargo: limpo(campos, 'cargo'),
    empresa: limpo(campos, 'empresa'),
    frase: limpo(campos, 'frase'),
    endereco: limpo(campos, 'endereco'),
  };
  if (!dados.nome) erros.nome = MENSAGENS.nome;

  for (const campo of Object.keys(LEITORES) as (keyof typeof LEITORES)[]) {
    const texto = limpo(campos, campo);
    if (!texto) continue;
    const leitura = LEITORES[campo](texto);
    if (leitura === null) continue;
    if ('erro' in leitura) erros[campo] = leitura.erro;
    else (dados as unknown as Record<string, unknown>)[campo] = leitura.valor;
  }
  return { dados, erros };
}
