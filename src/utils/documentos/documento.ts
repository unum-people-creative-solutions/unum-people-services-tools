// O documento que vira PDF (door 5): o orçamento e o recibo montam este formato, já com o texto como sai na
// página, e o layout e o desenho não sabem de qual dos dois ele veio. Também ficam aqui as peças que os dois
// montam igual: as linhas do documento e do WhatsApp, o primeiro nome e o link do resumo.

import { formatarDocumento, formatarWhatsapp } from './campos';
import { linkDoWhatsapp, normalizarCelular } from '../whatsapp';

export interface LogoDoDocumento {
  /** PNG em data URL. */
  dataUrl: string;
  largura: number;
  altura: number;
}

export interface ItemDoDocumento {
  descricao: string;
  quantidade: string;
  valorUnitario: string;
  total: string;
}

export interface LinhaDosTotais {
  rotulo: string;
  valor: string;
  /** A linha do total, em negrito e maior, com o filete em cima. */
  destaque?: boolean;
}

export interface BlocoDeTexto {
  /** O rótulo em negrito, sem os dois-pontos: "Pagamento". Vazio, o bloco é um parágrafo só com o texto. */
  titulo: string;
  /** Pode ter quebras de linha. */
  texto: string;
}

/** O quadro logo depois do cabeçalho: o rótulo à esquerda e o valor, em negrito e maior, à direita. */
export interface DestaqueDoDocumento {
  rotulo: string;
  valor: string;
}

/** O fecho assinado, depois da frase final: o local e a data à direita, e a assinatura centrada sobre a linha. */
export interface AssinaturaDoDocumento {
  /** "São Paulo - SP, 19 de dezembro de 2026." */
  localEData: string;
  /** O nome embaixo da linha, em negrito. */
  nome: string;
  /** As linhas embaixo do nome: o nome do negócio, o CPF ou o CNPJ. */
  linhas: string[];
  /** A assinatura desenhada (PNG), sobre a linha; sem ela, a linha fica para assinar no papel. */
  imagem: LogoDoDocumento | null;
}

export interface DocumentoParaPdf {
  /** "Orçamento": o topo diz "Orçamento nº {numero}". */
  titulo: string;
  numero: number;
  /** As linhas embaixo do número: "Data: 19/12/2026", "Válido até: 03/01/2027". */
  linhasDoCabecalho: string[];
  negocio: { nome: string; linhas: string[]; logo: LogoDoDocumento | null };
  /** `rotulo` vem antes do nome: "Para". Sem ele, a página não tem a seção "Para:". */
  cliente?: { rotulo: string; nome: string; linhas: string[] };
  destaque?: DestaqueDoDocumento;
  itens?: ItemDoDocumento[];
  totais?: LinhaDosTotais[];
  blocos: BlocoDeTexto[];
  fraseFinal: string;
  /** Com a assinatura, o documento é de uma página só: o texto diminui, se preciso, para caber nela. */
  assinatura?: AssinaturaDoDocumento;
}

/** O título com o número: "Orçamento nº 12". */
export const tituloComNumero = (documento: Pick<DocumentoParaPdf, 'titulo' | 'numero'>) =>
  `${documento.titulo} nº ${documento.numero}`;

/** "CNPJ 12.345.678/0001-90" ou "CPF 123.456.789-09"; nada se os dígitos não formam nenhum dos dois. */
export function linhaDoDocumento(digitos: string): string[] {
  if (digitos.length === 11) return [`CPF ${formatarDocumento(digitos)}`];
  if (digitos.length === 14) return [`CNPJ ${formatarDocumento(digitos)}`];
  return [];
}
export const linhaDoWhatsapp = (digitos: string) => (digitos ? [`WhatsApp ${formatarWhatsapp(digitos)}`] : []);
export const seTiver = (texto: string) => (texto.trim() ? [texto.trim()] : []);

/** A primeira palavra do nome, sem os espaços das pontas. */
export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? '';

/** O link do resumo: para o WhatsApp do cliente, ou, sem ele, para a pessoa escolher a conversa. */
export function linkDoResumo(telefoneDoCliente: string, mensagem: string): string {
  const nacional = normalizarCelular(telefoneDoCliente);
  return nacional ? linkDoWhatsapp(nacional, mensagem) : `https://wa.me/?text=${encodeURIComponent(mensagem)}`;
}
