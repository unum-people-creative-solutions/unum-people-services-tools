'use client';

import React from 'react';
import type { DocumentoParaPdf } from '../../utils/documentos/documento';
import { ALTURA_DA_PAGINA, LARGURA_DA_PAGINA, montarPaginas, type Medidor } from '../../utils/documentos/layout';

interface PreviaDoDocumentoProps {
  documento: DocumentoParaPdf;
  /** O nome acessível da prévia: "Prévia do orçamento". */
  rotulo: string;
  /** A medida do texto; sem ela, a do navegador (a Helvetica do PDF e a Arial têm as mesmas larguras). */
  medir?: Medidor;
}

const FONTE = 'Helvetica, Arial, "Liberation Sans", sans-serif';

/** A medida do texto pelo canvas do navegador; sem canvas (servidor, testes), uma média por letra. */
function medidorDoNavegador(): Medidor {
  let contexto: CanvasRenderingContext2D | null = null;
  try {
    contexto = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  } catch {
    contexto = null;
  }
  return (texto, tamanho, negrito) => {
    if (!contexto) return texto.length * tamanho * (negrito ? 0.56 : 0.52);
    contexto.font = `${negrito ? 'bold ' : ''}100px ${FONTE}`;
    return (contexto.measureText(texto).width * tamanho) / 100;
  };
}

const emPorCento = (x: number, total: number) => `${(x / total) * 100}%`;
/** 1 pt do PDF em unidades da largura da prévia: a página inteira cabe na caixa, qualquer que seja a tela. */
const pt = (valor: number) => `${(valor / LARGURA_DA_PAGINA) * 100}cqw`;

/**
 * A prévia na tela: as mesmas páginas que o PDF terá (o layout é o mesmo, `montarPaginas`), uma embaixo da outra,
 * redimensionadas à largura da área. Os textos vêm na ordem do layout.
 */
export function PreviaDoDocumento({ documento, rotulo, medir }: PreviaDoDocumentoProps) {
  const paginas = React.useMemo(() => montarPaginas(documento, medir ?? medidorDoNavegador()), [documento, medir]);

  return (
    <div role="group" aria-label={rotulo} className="flex flex-col gap-3">
      {paginas.map((pagina, i) => (
        <div
          key={i}
          style={{ aspectRatio: `${LARGURA_DA_PAGINA} / ${ALTURA_DA_PAGINA}`, containerType: 'inline-size' }}
          className="relative w-full overflow-hidden rounded-lg border border-ui-line bg-white shadow-[0_1px_4px_rgba(20,20,43,0.18)]"
        >
          {pagina.elementos.map((e, j) => {
            if (e.tipo === 'texto') {
              return (
                <span
                  key={j}
                  data-texto
                  style={{
                    position: 'absolute',
                    left: emPorCento(e.x, LARGURA_DA_PAGINA),
                    // Com `line-height: 1`, a linha de base fica 0,8465 do corpo abaixo do topo da caixa.
                    top: emPorCento(e.y - 0.8465 * e.tamanho, ALTURA_DA_PAGINA),
                    fontSize: pt(e.tamanho),
                    lineHeight: 1,
                    fontFamily: FONTE,
                    fontWeight: e.negrito ? 700 : 400,
                    color: e.cor,
                    whiteSpace: 'pre',
                  }}
                >
                  {e.texto}
                </span>
              );
            }
            if (e.tipo === 'linha') {
              return (
                <span
                  key={j}
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: emPorCento(Math.min(e.x1, e.x2), LARGURA_DA_PAGINA),
                    top: emPorCento(Math.min(e.y1, e.y2), ALTURA_DA_PAGINA),
                    width: emPorCento(Math.abs(e.x2 - e.x1), LARGURA_DA_PAGINA),
                    height: pt(e.espessura),
                    backgroundColor: e.cor,
                  }}
                />
              );
            }
            if (e.tipo === 'moldura') {
              // O traço passa sobre a borda da caixa, como no PDF: a caixa da tela começa meia espessura antes.
              return (
                <span
                  key={j}
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    boxSizing: 'border-box',
                    left: emPorCento(e.x - e.espessura / 2, LARGURA_DA_PAGINA),
                    top: emPorCento(e.y - e.espessura / 2, ALTURA_DA_PAGINA),
                    width: emPorCento(e.largura + e.espessura, LARGURA_DA_PAGINA),
                    height: emPorCento(e.altura + e.espessura, ALTURA_DA_PAGINA),
                    border: `${pt(e.espessura)} solid ${e.cor}`,
                    borderRadius: pt(e.raio),
                  }}
                />
              );
            }
            return (
              // eslint-disable-next-line @next/next/no-img-element -- é uma data URL do aparelho, o `next/image` não otimiza
              <img
                key={j}
                src={e.dataUrl}
                alt=""
                style={{
                  position: 'absolute',
                  left: emPorCento(e.x, LARGURA_DA_PAGINA),
                  top: emPorCento(e.y, ALTURA_DA_PAGINA),
                  width: emPorCento(e.largura, LARGURA_DA_PAGINA),
                  height: emPorCento(e.altura, ALTURA_DA_PAGINA),
                }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
