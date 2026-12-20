// O documento que vira PDF (door 5): o orçamento e o recibo montam este formato, já com o texto como sai na
// página, e o layout e o desenho não sabem de qual dos dois ele veio.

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
  /** O rótulo em negrito, sem os dois-pontos: "Pagamento". */
  titulo: string;
  /** Pode ter quebras de linha. */
  texto: string;
}

export interface DocumentoParaPdf {
  /** "Orçamento": o topo diz "Orçamento nº {numero}". */
  titulo: string;
  numero: number;
  /** As linhas embaixo do número: "Data: 19/12/2026", "Válido até: 03/01/2027". */
  linhasDoCabecalho: string[];
  negocio: { nome: string; linhas: string[]; logo: LogoDoDocumento | null };
  /** `rotulo` vem antes do nome: "Para". */
  cliente: { rotulo: string; nome: string; linhas: string[] };
  itens?: ItemDoDocumento[];
  totais?: LinhaDosTotais[];
  blocos: BlocoDeTexto[];
  fraseFinal: string;
}

/** O título com o número: "Orçamento nº 12". */
export const tituloComNumero = (documento: Pick<DocumentoParaPdf, 'titulo' | 'numero'>) =>
  `${documento.titulo} nº ${documento.numero}`;
