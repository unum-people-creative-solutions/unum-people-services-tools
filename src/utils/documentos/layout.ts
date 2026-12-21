// O layout do PDF (door 4 e door 5): uma função pura que diz o que vai em cada página e onde. Ela não desenha
// nem carrega o `pdf-lib`: recebe a medida do texto e devolve textos, filetes e imagens. Quem desenha é
// `pdf.ts`. As medidas seguem o protótipo (`.doc`: 1 px dele é 1 pt aqui), com a Helvetica do PDF.
//
// As coordenadas contam do canto de cima à esquerda, em pontos. O `y` de um texto é a linha de base.

import {
  tituloComNumero,
  type AssinaturaDoDocumento,
  type DestaqueDoDocumento,
  type DocumentoParaPdf,
  type ItemDoDocumento,
  type LinhaDosTotais,
} from './documento';
import { paraWinAnsi } from './winAnsi';

/** A4 em pé. */
export const LARGURA_DA_PAGINA = 595.28;
export const ALTURA_DA_PAGINA = 841.89;
export const MARGEM = 40;
const DIREITA = LARGURA_DA_PAGINA - MARGEM;
const LARGURA_UTIL = DIREITA - MARGEM;

export const CORES = {
  tinta: '#14142b',
  apagado: '#4a4d6a',
  filete: '#d5d7e3',
  fileteClaro: '#e4e5ef',
  rodape: '#8a8db0',
} as const;

export type Elemento =
  | { tipo: 'texto'; texto: string; x: number; y: number; tamanho: number; negrito: boolean; largura: number; cor: string }
  | { tipo: 'linha'; x1: number; y1: number; x2: number; y2: number; espessura: number; cor: string }
  | { tipo: 'imagem'; x: number; y: number; largura: number; altura: number; dataUrl: string }
  /** Um retângulo de cantos arredondados, só o contorno: o traço passa sobre a borda da caixa. */
  | { tipo: 'moldura'; x: number; y: number; largura: number; altura: number; raio: number; espessura: number; cor: string };

export interface Pagina {
  elementos: Elemento[];
}

/** A largura do texto, em pontos, na Helvetica (`negrito`: Helvetica-Bold) do tamanho dado. */
export type Medidor = (texto: string, tamanho: number, negrito: boolean) => number;

export const RODAPE = 'Feito grátis com Unum People Tools · tools.unumpeople.com.br';

const LOGO_ALTURA_MAXIMA = 56;
const LOGO_LARGURA_MAXIMA = 112;
const CORPO = 10;
const LINHA = 14;
const RECUO_DA_CELULA = 4;
const LARGURA_DOS_TOTAIS = 210;
const ALTURA_DO_RODAPE = 6 + 8 * 1.4;
const LINHA_DO_RODAPE = ALTURA_DA_PAGINA - MARGEM - ALTURA_DO_RODAPE;
/** Onde o conteúdo para, com folga antes do filete do rodapé. */
const FIM_DO_CONTEUDO = LINHA_DO_RODAPE - 12;

/** O parágrafo sem título (o "Recebi de..." do recibo) e o local e a data: 11 pt, como no protótipo. */
const CORPO_DO_PARAGRAFO = 11;
const LINHA_DO_PARAGRAFO = 11 * 1.6;
const LINHA_DO_LOCAL = 11 * 1.4;
/** A assinatura: a imagem cabe em 200 × 48 pt e passa 6 pt da linha, que tem 260 pt e fica 50 pt abaixo do topo. */
const ASSINATURA_ALTURA_MAXIMA = 48;
const ASSINATURA_LARGURA_MAXIMA = 200;
const LARGURA_DA_LINHA_DA_ASSINATURA = 260;
const ACIMA_DA_LINHA = 50;
const IMAGEM_ABAIXO_DA_LINHA = 6;
/** O documento de uma página só diminui o texto do fluxo de 5 em 5 %, até a metade, até ele caber. */
const PASSO_DA_ESCALA = 0.05;
const PASSOS_DA_ESCALA = 10;

/** A linha de base de um texto numa linha de `altura` que começa em `topo` (a Helvetica sobe 0,905 e desce 0,212). */
const base = (topo: number, tamanho: number, altura: number) => topo + (altura - 1.117 * tamanho) / 2 + 0.905 * tamanho;

/**
 * Quebra o texto nas larguras dadas: a primeira linha tem `primeira`, as outras `outras`. Respeita as quebras
 * de linha do texto, quebra nos espaços e, quando uma palavra sozinha não cabe, letra a letra.
 */
function quebrar(texto: string, primeira: number, outras: number, tamanho: number, negrito: boolean, medir: Medidor): string[] {
  const linhas: string[] = [];
  const cabe = (t: string) => medir(t, tamanho, negrito) <= (linhas.length === 0 ? primeira : outras) + 0.001;
  for (const paragrafo of texto.split('\n')) {
    let linha = '';
    for (const palavra of paragrafo.split(' ')) {
      const junto = linha === '' ? palavra : `${linha} ${palavra}`;
      if (cabe(junto)) {
        linha = junto;
        continue;
      }
      if (linha.trim() !== '') linhas.push(linha.trimEnd());
      linha = '';
      if (cabe(palavra)) {
        linha = palavra;
        continue;
      }
      for (const letra of Array.from(palavra)) {
        if (linha !== '' && !cabe(linha + letra)) {
          linhas.push(linha);
          linha = '';
        }
        linha += letra;
      }
    }
    linhas.push(linha.trimEnd());
  }
  return linhas;
}

/** Um pedaço da página que não se parte: a quebra de página só acontece entre trechos. */
interface Trecho {
  /** O espaço antes dele, que some quando ele abre a página. */
  antes: number;
  altura: number;
  desenhar: (topo: number) => Elemento[];
  /** Uma linha da tabela: na página nova, o cabeçalho da tabela vem antes. */
  daTabela?: boolean;
}

/** Vários trechos que vão juntos para a mesma página. */
function juntar(trechos: Trecho[]): Trecho {
  const [primeiro, ...resto] = trechos;
  return {
    antes: primeiro.antes,
    altura: primeiro.altura + resto.reduce((soma, t) => soma + t.antes + t.altura, 0),
    daTabela: primeiro.daTabela,
    desenhar: (topo) => {
      const elementos = primeiro.desenhar(topo);
      let y = topo + primeiro.altura;
      for (const t of resto) {
        elementos.push(...t.desenhar(y + t.antes));
        y += t.antes + t.altura;
      }
      return elementos;
    },
  };
}

const alturaDe = (trechos: Trecho[]) => (trechos.length === 0 ? 0 : juntar(trechos).altura);

/** O documento só com o texto que a Helvetica do PDF escreve. */
function emWinAnsi(d: DocumentoParaPdf): DocumentoParaPdf {
  const t = paraWinAnsi;
  return {
    ...d,
    titulo: t(d.titulo),
    linhasDoCabecalho: d.linhasDoCabecalho.map(t),
    negocio: { ...d.negocio, nome: t(d.negocio.nome), linhas: d.negocio.linhas.map(t) },
    cliente: d.cliente && { rotulo: t(d.cliente.rotulo), nome: t(d.cliente.nome), linhas: d.cliente.linhas.map(t) },
    destaque: d.destaque && { rotulo: t(d.destaque.rotulo), valor: t(d.destaque.valor) },
    itens: d.itens?.map((item) => ({
      descricao: t(item.descricao),
      quantidade: t(item.quantidade),
      valorUnitario: t(item.valorUnitario),
      total: t(item.total),
    })),
    totais: d.totais?.map((linha) => ({ ...linha, rotulo: t(linha.rotulo), valor: t(linha.valor) })),
    blocos: d.blocos.map((bloco) => ({ titulo: t(bloco.titulo), texto: t(bloco.texto) })),
    fraseFinal: t(d.fraseFinal),
    assinatura: d.assinatura && {
      ...d.assinatura,
      localEData: t(d.assinatura.localEData),
      nome: t(d.assinatura.nome),
      linhas: d.assinatura.linhas.map(t),
    },
  };
}

/** As páginas do documento, cada uma com o rodapé "Página x de y". */
export function montarPaginas(documentoOriginal: DocumentoParaPdf, medir: Medidor): Pagina[] {
  const documento = emWinAnsi(documentoOriginal);

  const texto = (t: string, x: number, y: number, tamanho: number, negrito: boolean, cor: string): Elemento => ({
    tipo: 'texto',
    texto: t,
    x,
    y,
    tamanho,
    negrito,
    largura: medir(t, tamanho, negrito),
    cor,
  });
  const aDireita = (t: string, direita: number, y: number, tamanho: number, negrito: boolean, cor: string) =>
    texto(t, direita - medir(t, tamanho, negrito), y, tamanho, negrito, cor);
  const filete = (x1: number, x2: number, y: number, cor: string): Elemento => ({ tipo: 'linha', x1, y1: y, x2, y2: y, espessura: 1, cor });
  /** Linhas de texto, uma embaixo da outra, a partir de `topo`. */
  const linhasDeTexto = (linhas: string[], x: number, topo: number, tamanho: number, altura: number, negrito: boolean, cor: string) =>
    linhas.filter((l) => l !== '').length === 0
      ? []
      : linhas.flatMap((l, i) => (l === '' ? [] : [texto(l, x, base(topo + i * altura, tamanho, altura), tamanho, negrito, cor)]));

  // 1 e 2: o negócio (com o logo) à esquerda; o número, a data e a validade à direita.
  const topoDaPagina: Elemento[] = [];
  const { negocio } = documento;
  let xDoNegocio = MARGEM;
  let alturaDoLogo = 0;
  if (negocio.logo) {
    const escala = Math.min(LOGO_ALTURA_MAXIMA / negocio.logo.altura, LOGO_LARGURA_MAXIMA / negocio.logo.largura);
    const largura = negocio.logo.largura * escala;
    alturaDoLogo = negocio.logo.altura * escala;
    topoDaPagina.push({ tipo: 'imagem', x: MARGEM, y: MARGEM, largura, altura: alturaDoLogo, dataUrl: negocio.logo.dataUrl });
    xDoNegocio = MARGEM + largura + 12;
  }

  const titulo = tituloComNumero(documento);
  const larguraDaDireita = Math.max(medir(titulo, 16, true), ...documento.linhasDoCabecalho.map((l) => medir(l, CORPO, false)));
  let yDaDireita = MARGEM;
  topoDaPagina.push(aDireita(titulo, DIREITA, base(yDaDireita, 16, 22.4), 16, true, CORES.tinta));
  yDaDireita += 22.4 + 4;
  for (const linha of documento.linhasDoCabecalho) {
    topoDaPagina.push(aDireita(linha, DIREITA, base(yDaDireita, CORPO, LINHA), CORPO, false, CORES.apagado));
    yDaDireita += LINHA;
  }

  const larguraDoNegocio = DIREITA - larguraDaDireita - 20 - xDoNegocio;
  let yDoNegocio = MARGEM;
  const linhasDoNome = quebrar(negocio.nome, larguraDoNegocio, larguraDoNegocio, 13, true, medir);
  topoDaPagina.push(...linhasDeTexto(linhasDoNome, xDoNegocio, yDoNegocio, 13, 18.2, true, CORES.tinta));
  yDoNegocio += linhasDoNome.length * 18.2 + 2;
  const dadosDoNegocio = negocio.linhas.flatMap((l) => quebrar(l, larguraDoNegocio, larguraDoNegocio, CORPO, false, medir));
  topoDaPagina.push(...linhasDeTexto(dadosDoNegocio, xDoNegocio, yDoNegocio, CORPO, LINHA, false, CORES.apagado));
  yDoNegocio += dadosDoNegocio.length * LINHA;

  const fimDoTopo = Math.max(MARGEM + alturaDoLogo, yDoNegocio, yDaDireita) + 14;
  topoDaPagina.push(filete(MARGEM, DIREITA, fimDoTopo, CORES.filete));

  // 3: para quem é (o recibo não tem a seção).
  let y = fimDoTopo;
  const { cliente } = documento;
  if (cliente) {
    y += 12;
    const linhasDoCliente = quebrar(`${cliente.rotulo}: ${cliente.nome}`, LARGURA_UTIL, LARGURA_UTIL, CORPO, true, medir);
    topoDaPagina.push(...linhasDeTexto(linhasDoCliente, MARGEM, y, CORPO, LINHA, true, CORES.tinta));
    y += linhasDoCliente.length * LINHA + 2;
    const dadosDoCliente = cliente.linhas.flatMap((l) => quebrar(l, LARGURA_UTIL, LARGURA_UTIL, CORPO, false, medir));
    topoDaPagina.push(...linhasDeTexto(dadosDoCliente, MARGEM, y, CORPO, LINHA, false, CORES.apagado));
    y += dadosDoCliente.length * LINHA + 12;
    topoDaPagina.push(filete(MARGEM, DIREITA, y, CORES.filete));
  }
  const inicioDoFluxo = y;

  // 4: a tabela. As colunas de número têm a largura do protótipo, ou mais, se um valor não couber.
  const itens = documento.itens ?? [];
  const larguraDaColuna = (minima: number, cabecalho: string, valores: string[]) =>
    Math.max(minima, medir(cabecalho, 9.5, true) + 2 * RECUO_DA_CELULA, ...valores.map((v) => medir(v, CORPO, false) + 2 * RECUO_DA_CELULA));
  const larguraDoTotal = larguraDaColuna(81, 'Total', itens.map((i) => i.total));
  const larguraDoValor = larguraDaColuna(81, 'Valor unit.', itens.map((i) => i.valorUnitario));
  const larguraDaQtd = larguraDaColuna(50, 'Qtd.', itens.map((i) => i.quantidade));
  const direitaDoTotal = DIREITA - RECUO_DA_CELULA;
  const direitaDoValor = DIREITA - larguraDoTotal - RECUO_DA_CELULA;
  const direitaDaQtd = DIREITA - larguraDoTotal - larguraDoValor - RECUO_DA_CELULA;
  const xDaDescricao = MARGEM + RECUO_DA_CELULA;
  const larguraDaDescricao = DIREITA - larguraDoTotal - larguraDoValor - larguraDaQtd - RECUO_DA_CELULA - xDaDescricao;

  const cabecalhoDaTabela: Trecho = {
    antes: 14,
    altura: 5 + 9.5 * 1.4 + 5 + 1,
    desenhar: (topo) => {
      const b = base(topo + 5, 9.5, 9.5 * 1.4);
      return [
        texto('Descrição', xDaDescricao, b, 9.5, true, CORES.tinta),
        aDireita('Qtd.', direitaDaQtd, b, 9.5, true, CORES.tinta),
        aDireita('Valor unit.', direitaDoValor, b, 9.5, true, CORES.tinta),
        aDireita('Total', direitaDoTotal, b, 9.5, true, CORES.tinta),
        filete(MARGEM, DIREITA, topo + 5 + 9.5 * 1.4 + 5, CORES.tinta),
      ];
    },
  };
  const linhaDaTabela = (item: ItemDoDocumento): Trecho => {
    const descricao = quebrar(item.descricao, larguraDaDescricao, larguraDaDescricao, CORPO, false, medir);
    const altura = 7 + descricao.length * LINHA + 7;
    return {
      antes: 0,
      altura: altura + 1,
      daTabela: true,
      desenhar: (topo) => {
        const b = base(topo + 7, CORPO, LINHA);
        return [
          ...linhasDeTexto(descricao, xDaDescricao, topo + 7, CORPO, LINHA, false, CORES.tinta),
          aDireita(item.quantidade, direitaDaQtd, b, CORPO, false, CORES.tinta),
          aDireita(item.valorUnitario, direitaDoValor, b, CORPO, false, CORES.tinta),
          aDireita(item.total, direitaDoTotal, b, CORPO, false, CORES.tinta),
          filete(MARGEM, DIREITA, topo + altura, CORES.fileteClaro),
        ];
      },
    };
  };

  // 3a: o quadro do destaque, logo depois do cabeçalho: o rótulo à esquerda e o valor à direita, na mesma base.
  const trechoDoDestaque = (destaque: DestaqueDoDocumento, s: number): Trecho => {
    const recuoX = 12 * s;
    const recuoY = 10 * s;
    const linhaDoValor = 16 * 1.4 * s;
    const altura = 1 + recuoY + linhaDoValor + recuoY + 1;
    return {
      antes: 18 * s,
      altura,
      desenhar: (topo) => {
        const b = base(topo + 1 + recuoY, 16 * s, linhaDoValor);
        return [
          { tipo: 'moldura', x: MARGEM + 0.5, y: topo + 0.5, largura: LARGURA_UTIL - 1, altura: altura - 1, raio: 6, espessura: 1, cor: CORES.tinta },
          texto(destaque.rotulo, MARGEM + 1 + recuoX, b, CORPO * s, false, CORES.apagado),
          aDireita(destaque.valor, DIREITA - 1 - recuoX, b, 16 * s, true, CORES.tinta),
        ];
      },
    };
  };

  // 8: o local e a data à direita, e a assinatura centrada: a imagem sobre a linha, e embaixo o nome e as linhas.
  const trechosDaAssinatura = (assinatura: AssinaturaDoDocumento, s: number): Trecho[] => {
    const tamanhoDoLocal = CORPO_DO_PARAGRAFO * s;
    const alturaDoLocal = LINHA_DO_LOCAL * s;
    const linhasDoLocal = quebrar(assinatura.localEData, LARGURA_UTIL, LARGURA_UTIL, tamanhoDoLocal, false, medir);
    const local: Trecho = {
      antes: 26 * s,
      altura: linhasDoLocal.length * alturaDoLocal,
      desenhar: (topo) =>
        linhasDoLocal.flatMap((l, i) =>
          l === '' ? [] : [aDireita(l, DIREITA, base(topo + i * alturaDoLocal, tamanhoDoLocal, alturaDoLocal), tamanhoDoLocal, false, CORES.tinta)],
        ),
    };

    const centro = LARGURA_DA_PAGINA / 2;
    const tamanho = CORPO * s;
    const altura = LINHA * s;
    const largura = LARGURA_DA_LINHA_DA_ASSINATURA;
    const embaixo = [
      ...quebrar(assinatura.nome, largura, largura, tamanho, true, medir).map((l) => ({ l, negrito: true })),
      ...assinatura.linhas.flatMap((linha) => quebrar(linha, largura, largura, tamanho, false, medir).map((l) => ({ l, negrito: false }))),
    ].filter(({ l }) => l !== '');
    const acima = ACIMA_DA_LINHA * s;
    const assinada: Trecho = {
      antes: 18 * s,
      altura: acima + 4 * s + embaixo.length * altura,
      desenhar: (topo) => {
        const yDaLinha = topo + acima;
        const elementos: Elemento[] = [];
        const { imagem } = assinatura;
        if (imagem) {
          const escala = Math.min((ASSINATURA_ALTURA_MAXIMA * s) / imagem.altura, (ASSINATURA_LARGURA_MAXIMA * s) / imagem.largura);
          const l = imagem.largura * escala;
          const a = imagem.altura * escala;
          elementos.push({ tipo: 'imagem', x: centro - l / 2, y: yDaLinha + IMAGEM_ABAIXO_DA_LINHA * s - a, largura: l, altura: a, dataUrl: imagem.dataUrl });
        }
        elementos.push({ tipo: 'linha', x1: centro - largura / 2, y1: yDaLinha, x2: centro + largura / 2, y2: yDaLinha, espessura: 1, cor: CORES.tinta });
        embaixo.forEach(({ l, negrito }, i) => {
          const b = base(yDaLinha + 4 * s + i * altura, tamanho, altura);
          elementos.push(texto(l, centro - medir(l, tamanho, negrito) / 2, b, tamanho, negrito, CORES.apagado));
        });
        return elementos;
      },
    };
    return [local, assinada];
  };

  // Os trechos do fluxo, com o texto do fecho na escala `s` (1 é o tamanho do protótipo; a tabela e os totais não mudam).
  const trechosNaEscala = (s: number): Trecho[] => {
    // 5: os totais, numa caixa à direita.
    const linhaDosTotais = (linha: LinhaDosTotais, primeira: boolean): Trecho => {
      const esquerda = DIREITA - LARGURA_DOS_TOTAIS;
      if (!linha.destaque) {
        return {
          antes: primeira ? 10 : 0,
          altura: 3 + LINHA + 3,
          desenhar: (topo) => {
            const b = base(topo + 3, CORPO, LINHA);
            return [
              texto(linha.rotulo, esquerda + RECUO_DA_CELULA, b, CORPO, false, CORES.tinta),
              aDireita(linha.valor, DIREITA - RECUO_DA_CELULA, b, CORPO, false, CORES.tinta),
            ];
          },
        };
      }
      return {
        antes: primeira ? 10 : 3,
        altura: 6 + 12 * 1.4 + 3,
        desenhar: (topo) => {
          const b = base(topo + 6, 12, 12 * 1.4);
          return [
            filete(esquerda, DIREITA, topo, CORES.tinta),
            texto(linha.rotulo, esquerda + RECUO_DA_CELULA, b, 12, true, CORES.tinta),
            aDireita(linha.valor, DIREITA - RECUO_DA_CELULA, b, 12, true, CORES.tinta),
          ];
        },
      };
    };
    const totais = (documento.totais ?? []).map((linha, i) => linhaDosTotais(linha, i === 0));

    // 6: pagamento, prazo e observações; cada linha é um trecho, para um texto comprido seguir na outra página. O
    // bloco sem título é um parágrafo só com o texto, maior e mais espaçado.
    const textos: Trecho[] = documento.blocos.flatMap((bloco, i) => {
      if (bloco.titulo === '') {
        const tamanho = CORPO_DO_PARAGRAFO * s;
        const altura = LINHA_DO_PARAGRAFO * s;
        return quebrar(bloco.texto, LARGURA_UTIL, LARGURA_UTIL, tamanho, false, medir).map((linha, j) => ({
          antes: j > 0 ? 0 : 18 * s,
          altura,
          desenhar: (topo: number) => (linha === '' ? [] : [texto(linha, MARGEM, base(topo, tamanho, altura), tamanho, false, CORES.tinta)]),
        }));
      }
      const tamanho = CORPO * s;
      const altura = LINHA * s;
      const rotulo = `${bloco.titulo}:`;
      const recuo = medir(rotulo, tamanho, true) + medir(' ', tamanho, false);
      const linhas = quebrar(bloco.texto, LARGURA_UTIL - recuo, LARGURA_UTIL, tamanho, false, medir);
      const primeiroDosTextos = i === 0 || documento.blocos[i - 1].titulo === '';
      return linhas.map((linha, j) => ({
        antes: (j > 0 ? 0 : primeiroDosTextos ? 16 : 6) * s,
        altura,
        desenhar: (topo: number) => {
          const b = base(topo, tamanho, altura);
          if (j > 0) return linha === '' ? [] : [texto(linha, MARGEM, b, tamanho, false, CORES.tinta)];
          return [texto(rotulo, MARGEM, b, tamanho, true, CORES.tinta), ...(linha === '' ? [] : [texto(linha, MARGEM + recuo, b, tamanho, false, CORES.tinta)])];
        },
      }));
    });

    // 7: a frase final.
    const tamanhoDaFrase = CORPO * s;
    const alturaDaFrase = LINHA * s;
    const linhasDaFrase = quebrar(documento.fraseFinal, LARGURA_UTIL, LARGURA_UTIL, tamanhoDaFrase, true, medir);
    const frase: Trecho = {
      antes: 18 * s,
      altura: linhasDaFrase.length * alturaDaFrase,
      desenhar: (topo) => linhasDeTexto(linhasDaFrase, MARGEM, topo, tamanhoDaFrase, alturaDaFrase, true, CORES.tinta),
    };

    // A ordem dos trechos, com o que vai junto: o cabeçalho da tabela com a primeira linha, e a última linha com o
    // que vem depois dela (os totais e, se cabem numa página, os textos e a frase), para nenhuma página ficar sem
    // a tabela e o fecho nunca ficar sozinho.
    const fecho = [...totais, ...textos, frase, ...(documento.assinatura ? trechosDaAssinatura(documento.assinatura, s) : [])];
    const espacoDaPagina = FIM_DO_CONTEUDO - MARGEM - cabecalhoDaTabela.altura;
    const linhas = itens.map(linhaDaTabela);
    const destaque = documento.destaque ? [trechoDoDestaque(documento.destaque, s)] : [];
    if (linhas.length === 0) return [...destaque, ...fecho];
    const ultima = linhas[linhas.length - 1];
    const comAUltima = alturaDe([{ ...ultima, antes: 0 }, ...fecho]) <= espacoDaPagina ? [ultima, ...fecho] : [ultima, ...totais];
    const depois = fecho.slice(comAUltima.length - 1);
    const meio = linhas.slice(1, -1);
    return [
      ...destaque,
      ...(linhas.length === 1
        ? [juntar([cabecalhoDaTabela, ...comAUltima]), ...depois]
        : [juntar([cabecalhoDaTabela, linhas[0]]), ...meio, juntar(comAUltima), ...depois]),
    ];
  };

  // O documento assinado é de uma página só: o texto do fecho diminui até o fluxo caber nela.
  const ocupa = (trechos: Trecho[]) => (trechos.length === 0 ? 0 : trechos[0].antes + alturaDe(trechos));
  let trechos = trechosNaEscala(1);
  for (let passo = 1; documento.assinatura && passo <= PASSOS_DA_ESCALA && ocupa(trechos) > FIM_DO_CONTEUDO - inicioDoFluxo; passo++) {
    trechos = trechosNaEscala(1 - passo * PASSO_DA_ESCALA);
  }

  // O fluxo: cada trecho vai na página de agora, ou abre a seguinte se não cabe.
  const paginas: Elemento[][] = [topoDaPagina];
  let atual = topoDaPagina;
  y = inicioDoFluxo;
  let inicioDaPagina = y;
  const colocar = (trecho: Trecho) => {
    const comeco = y === inicioDaPagina;
    const topo = y + (comeco && paginas.length > 1 ? 0 : trecho.antes);
    if (topo + trecho.altura > FIM_DO_CONTEUDO && !comeco) {
      atual = [];
      paginas.push(atual);
      y = MARGEM;
      if (trecho.daTabela) {
        atual.push(...cabecalhoDaTabela.desenhar(y));
        y += cabecalhoDaTabela.altura;
      }
      inicioDaPagina = y;
      colocar(trecho);
      return;
    }
    atual.push(...trecho.desenhar(topo));
    y = topo + trecho.altura;
  };
  trechos.forEach(colocar);

  return paginas.map((elementos, i) => {
    const b = base(LINHA_DO_RODAPE + 6, 8, 8 * 1.4);
    return {
      elementos: [
        ...elementos,
        filete(MARGEM, DIREITA, LINHA_DO_RODAPE, CORES.fileteClaro),
        texto(RODAPE, MARGEM, b, 8, false, CORES.rodape),
        aDireita(`Página ${i + 1} de ${paginas.length}`, DIREITA, b, 8, false, CORES.rodape),
      ],
    };
  });
}
