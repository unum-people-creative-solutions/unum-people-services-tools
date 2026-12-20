// O recibo pronto para sair: quando ele está pronto e o que falta, o documento que vira PDF (door 3 e door 4),
// o nome do arquivo e o resumo do WhatsApp.

import { nomeDoArquivoDoDocumento } from '../documentos/arquivo';
import { formatarData } from '../documentos/datas';
import type { DocumentoParaPdf } from '../documentos/documento';
import type { Negocio } from '../documentos/negocio';
import { formatarReais } from '../numeros';
import { ROTULOS_DAS_FORMAS } from '../orcamento/armazenamento';
import { linhaDoDocumento, linhaDoWhatsapp, primeiroNome, seTiver } from '../orcamento/documento';
import type { Recibo } from './armazenamento';
import type { Assinatura } from './assinatura';
import { dataPorExtenso, valorPorExtenso } from './extenso';
import { errosDoRecibo } from './regras';

export { linkDoResumo, primeiroNome } from '../orcamento/documento';

export const FALTA = {
  negocio: 'o nome do seu negócio',
  pagador: 'o nome de quem pagou',
  valor: 'o valor recebido',
  referente: 'a que se refere o pagamento',
  corrigir: 'corrigir os campos marcados',
} as const;

const MINIMO_DO_NOME_DO_NEGOCIO = 2;

/**
 * O que falta para o PDF, na ordem da tela; vazio quando o recibo está pronto (S2 AC 1): nome do negócio com 2
 * caracteres ou mais, nome de quem pagou, valor maior que 0, "Referente a" com texto e nenhum erro de campo. O
 * valor acima do limite é um erro de campo ("corrigir os campos marcados"), não um valor que falta.
 */
export function oQueFalta(negocio: Negocio, recibo: Recibo): string[] {
  const falta: string[] = [];
  if (negocio.nome.trim().length < MINIMO_DO_NOME_DO_NEGOCIO) falta.push(FALTA.negocio);
  if (recibo.pagador.nome.trim() === '') falta.push(FALTA.pagador);
  if (recibo.valorCentavos <= 0) falta.push(FALTA.valor);
  if (recibo.referente.trim() === '') falta.push(FALTA.referente);
  if (Object.keys(errosDoRecibo(negocio, recibo)).length > 0) falta.push(FALTA.corrigir);
  return falta;
}

export const reais = (centavos: number) => formatarReais(centavos / 100);

/** ", CPF 123.456.789-09" ou ", CNPJ 12.345.678/0001-90" no "Recebi de"; nada sem o documento. */
const documentoDoPagador = (digitos: string) => linhaDoDocumento(digitos).map((linha) => `, ${linha}`).join('');

const mesmoNome = (a: string, b: string) => a.toLocaleLowerCase('pt-BR') === b.toLocaleLowerCase('pt-BR');

/**
 * O recibo no formato do PDF (door 3 e door 4), com o texto como ele sai na página: o cabeçalho da base, o quadro
 * "Valor recebido", o "Recebi de...", a forma e as observações, a frase final, o local e a data e a assinatura.
 * `assinatura` é a desenhada no quadro, que só vive na memória da página.
 */
export function documentoDoRecibo(negocio: Negocio, recibo: Recibo, assinatura: Assinatura | null): DocumentoParaPdf {
  const nomeDoNegocio = negocio.nome.trim();
  const valor = reais(recibo.valorCentavos);
  const recebi =
    `Recebi de ${recibo.pagador.nome.trim()}${documentoDoPagador(recibo.pagador.documento)}, a importância de ${valor} ` +
    `(${valorPorExtenso(recibo.valorCentavos)}), referente a ${recibo.referente.trim()}.`;
  const cidade = recibo.cidade.trim();
  const data = dataPorExtenso(recibo.data);
  const assinante = recibo.assinante.trim();
  const outroNome = assinante !== '' && !mesmoNome(assinante, nomeDoNegocio);

  return {
    titulo: 'Recibo',
    numero: recibo.numero,
    linhasDoCabecalho: [`Data: ${formatarData(recibo.data)}`],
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
    destaque: { rotulo: 'Valor recebido', valor },
    blocos: [
      { titulo: '', texto: recebi },
      { titulo: 'Forma de pagamento', texto: ROTULOS_DAS_FORMAS[recibo.forma] },
      ...seTiver(recibo.observacoes).map((texto) => ({ titulo: 'Observações', texto })),
    ],
    fraseFinal: 'Para clareza, firmo o presente recibo.',
    assinatura: {
      localEData: cidade ? `${cidade}, ${data}.` : `${data}.`,
      nome: assinante || nomeDoNegocio,
      linhas: [...(outroNome ? [nomeDoNegocio] : []), ...linhaDoDocumento(negocio.documento)],
      imagem: assinatura,
    },
  };
}

/** `recibo-7-maria-jose-souza.pdf` (S2 AC 7). */
export const nomeDoArquivoDoRecibo = (numero: number, pagador: string) => nomeDoArquivoDoDocumento('recibo', numero, pagador);

/** As 3 linhas do resumo do WhatsApp (S2 AC 9); o compartilhar leva o mesmo texto. */
export function resumoDoRecibo(negocio: Negocio, recibo: Recibo): string {
  return [
    `Olá, ${primeiroNome(recibo.pagador.nome)}! Segue o recibo nº ${recibo.numero} de ${negocio.nome.trim()}.`,
    `Valor recebido: ${reais(recibo.valorCentavos)} em ${formatarData(recibo.data)}.`,
    'Obrigado pela preferência!',
  ].join('\n');
}
