// O orçamento pronto para sair: quando ele está pronto e o que falta, o documento que vira PDF (door 5), o nome
// do arquivo e o resumo do WhatsApp.

import { nomeDoArquivoDoDocumento } from '../documentos/arquivo';
import { calcularTotais, totalDaLinha } from '../documentos/calculos';
import { formatarDocumento, formatarWhatsapp } from '../documentos/campos';
import { dataDeValidade, formatarData } from '../documentos/datas';
import type { BlocoDeTexto, DocumentoParaPdf, LinhaDosTotais } from '../documentos/documento';
import type { Negocio } from '../documentos/negocio';
import type { Item } from '../documentos/partes';
import { formatarNumero, formatarReais } from '../numeros';
import { linkDoWhatsapp, normalizarCelular } from '../whatsapp';
import { FORMAS_DE_PAGAMENTO, ROTULOS_DAS_FORMAS, type Orcamento } from './armazenamento';
import { errosDoOrcamento } from './regras';

export const FALTA = {
  negocio: 'o nome do seu negócio',
  cliente: 'o nome do cliente',
  item: 'um item com descrição e valor',
  corrigir: 'corrigir os campos marcados',
} as const;

const MINIMO_DO_NOME_DO_NEGOCIO = 2;

/** O item sem descrição e com valor 0 é uma linha em branco: não conta para nada e não vai para o PDF. */
const emBranco = (item: Item) => item.descricao.trim() === '' && item.valorCentavos === 0;
const itensQueContam = (orcamento: Orcamento) => orcamento.itens.filter((item) => !emBranco(item));

/**
 * O que falta para o PDF, na ordem da tela; vazio quando o orçamento está pronto (S2 AC 1): nome do negócio
 * com 2 caracteres ou mais, nome do cliente, um item com descrição e total maior que 0 e nenhum erro da S1-11.
 */
export function oQueFalta(negocio: Negocio, orcamento: Orcamento): string[] {
  const falta: string[] = [];
  if (negocio.nome.trim().length < MINIMO_DO_NOME_DO_NEGOCIO) falta.push(FALTA.negocio);
  if (orcamento.cliente.nome.trim() === '') falta.push(FALTA.cliente);
  const temItem = orcamento.itens.some(
    (item) => item.descricao.trim() !== '' && totalDaLinha(item.quantidade, item.valorCentavos) > 0,
  );
  if (!temItem) falta.push(FALTA.item);
  const erros = errosDoOrcamento(negocio, { ...orcamento, itens: itensQueContam(orcamento) });
  if (Object.keys(erros).length > 0) falta.push(FALTA.corrigir);
  return falta;
}

const reais = (centavos: number) => formatarReais(centavos / 100);

/** "CNPJ 12.345.678/0001-90" ou "CPF 123.456.789-09"; nada se os dígitos não formam nenhum dos dois. */
export function linhaDoDocumento(digitos: string): string[] {
  if (digitos.length === 11) return [`CPF ${formatarDocumento(digitos)}`];
  if (digitos.length === 14) return [`CNPJ ${formatarDocumento(digitos)}`];
  return [];
}
export const linhaDoWhatsapp = (digitos: string) => (digitos ? [`WhatsApp ${formatarWhatsapp(digitos)}`] : []);
export const seTiver = (texto: string) => (texto.trim() ? [texto.trim()] : []);

/** O orçamento no formato do PDF (door 4 e door 5), com o texto como ele sai na página. */
export function documentoDoOrcamento(negocio: Negocio, orcamento: Orcamento): DocumentoParaPdf {
  const totais = calcularTotais(orcamento.itens, orcamento.desconto);
  const linhasDosTotais: LinhaDosTotais[] = [
    { rotulo: 'Subtotal', valor: reais(totais.subtotal) },
    ...(totais.desconto > 0 ? [{ rotulo: 'Desconto', valor: `– ${reais(totais.desconto)}` }] : []),
    { rotulo: 'Total', valor: reais(totais.total), destaque: true },
  ];

  const formas = FORMAS_DE_PAGAMENTO.filter((forma) => orcamento.formas.includes(forma));
  const blocos: BlocoDeTexto[] = [
    ...(formas.length > 0 ? [{ titulo: 'Pagamento', texto: formas.map((forma) => ROTULOS_DAS_FORMAS[forma]).join(', ') }] : []),
    ...(formas.includes('pix') && negocio.pix.trim() ? [{ titulo: 'Chave Pix', texto: negocio.pix.trim() }] : []),
    ...seTiver(orcamento.condicoes).map((texto) => ({ titulo: 'Condições', texto })),
    ...seTiver(orcamento.prazo).map((texto) => ({ titulo: 'Prazo de entrega', texto })),
    ...seTiver(orcamento.observacoes).map((texto) => ({ titulo: 'Observações', texto })),
  ];

  const nomeDoNegocio = negocio.nome.trim();
  return {
    titulo: 'Orçamento',
    numero: orcamento.numero,
    linhasDoCabecalho: [
      `Data: ${formatarData(orcamento.emissao)}`,
      `Válido até: ${dataDeValidade(orcamento.emissao, orcamento.validadeDias)}`,
    ],
    negocio: {
      nome: nomeDoNegocio,
      linhas: [
        ...linhaDoDocumento(negocio.documento),
        ...linhaDoWhatsapp(negocio.telefone),
        ...seTiver(negocio.email),
        ...seTiver(negocio.endereco),
      ],
      logo: negocio.logo,
    },
    cliente: {
      rotulo: 'Para',
      nome: orcamento.cliente.nome.trim(),
      linhas: [
        ...linhaDoWhatsapp(orcamento.cliente.telefone),
        ...linhaDoDocumento(orcamento.cliente.documento),
        ...seTiver(orcamento.cliente.endereco),
      ],
    },
    itens: itensQueContam(orcamento).map((item) => ({
      descricao: item.descricao.trim(),
      quantidade: formatarNumero(item.quantidade),
      valorUnitario: reais(item.valorCentavos),
      total: reais(totalDaLinha(item.quantidade, item.valorCentavos)),
    })),
    totais: linhasDosTotais,
    blocos,
    fraseFinal: `Para aprovar, responda a mensagem ou fale com ${nomeDoNegocio}.`,
  };
}

/** `orcamento-12-maria-jose-souza.pdf` (S2 AC 6). */
export const nomeDoArquivoDoOrcamento = (numero: number, cliente: string) => nomeDoArquivoDoDocumento('orcamento', numero, cliente);

/** A primeira palavra do nome, sem os espaços das pontas. */
export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? '';

/** As 4 linhas do resumo do WhatsApp (S2 AC 9). */
export function resumoDoOrcamento(negocio: Negocio, orcamento: Orcamento): string {
  const { total } = calcularTotais(orcamento.itens, orcamento.desconto);
  return [
    `Olá, ${primeiroNome(orcamento.cliente.nome)}! Segue o orçamento nº ${orcamento.numero} de ${negocio.nome.trim()}.`,
    `Total: ${reais(total)}`,
    `Válido até ${dataDeValidade(orcamento.emissao, orcamento.validadeDias)}.`,
    'Para aprovar, é só responder esta mensagem.',
  ].join('\n');
}

/** O link do resumo: para o WhatsApp do cliente, ou, sem ele, para a pessoa escolher a conversa. */
export function linkDoResumo(telefoneDoCliente: string, mensagem: string): string {
  const nacional = normalizarCelular(telefoneDoCliente);
  return nacional ? linkDoWhatsapp(nacional, mensagem) : `https://wa.me/?text=${encodeURIComponent(mensagem)}`;
}
