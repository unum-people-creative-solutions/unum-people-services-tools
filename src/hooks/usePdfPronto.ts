'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocumentoParaPdf } from '../utils/documentos/documento';
import { desenharPdf } from '../utils/documentos/pdf';

/** Espera depois da última mudança antes de desenhar o PDF: o arquivo fica pronto antes do toque, sem redesenhar a cada tecla. */
export const ATRASO_DO_PDF_MS = 600;

export type SituacaoDoPdf = 'faltando' | 'preparando' | 'pronto' | 'falhou';

export interface PdfPronto {
  situacao: SituacaoDoPdf;
  /** O PDF do documento de agora, quando `pronto`. */
  arquivo: File | null;
  /** Desenha de novo já, sem esperar (o "Baixar PDF" depois de uma falha). Rejeita se o PDF não sai. */
  refazer: () => Promise<File>;
}

/** O que é desenhado: o documento e o nome do arquivo. O texto é a identidade do PDF que se espera. */
const chaveDo = (documento: DocumentoParaPdf, nomeDoArquivo: string) => JSON.stringify({ documento, nomeDoArquivo });

async function gerar(chave: string): Promise<File> {
  const { documento, nomeDoArquivo } = JSON.parse(chave) as { documento: DocumentoParaPdf; nomeDoArquivo: string };
  const bytes = await desenharPdf(documento);
  return new File([bytes as BlobPart], nomeDoArquivo, { type: 'application/pdf' });
}

/**
 * O PDF do documento pronto, desenhado `ATRASO_DO_PDF_MS` depois da última mudança e de novo a cada mudança,
 * para o "Compartilhar PDF" chamar `navigator.share` com o arquivo já em mãos (o iPhone recusa o
 * compartilhamento com uma espera entre o toque e a chamada). Com `documento` `null` (não está pronto), nada é
 * desenhado e o desenho pendente é cancelado. O PDF de um documento que já mudou é descartado.
 */
export function usePdfPronto(documento: DocumentoParaPdf | null, nomeDoArquivo: string): PdfPronto {
  const chave = documento ? chaveDo(documento, nomeDoArquivo) : null;
  const [resultado, setResultado] = useState<{ chave: string; arquivo: File | null } | null>(null);
  const [refazendo, setRefazendo] = useState<string | null>(null);
  const chaveDeAgora = useRef(chave);
  const montado = useRef(true);

  useEffect(() => {
    chaveDeAgora.current = chave;
  }, [chave]);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  useEffect(() => {
    if (chave === null) return;
    let valeAinda = true;
    const espera = setTimeout(() => {
      gerar(chave)
        .catch(() => null)
        .then((arquivo) => {
          if (valeAinda) setResultado({ chave, arquivo });
        });
    }, ATRASO_DO_PDF_MS);
    return () => {
      valeAinda = false;
      clearTimeout(espera);
    };
  }, [chave]);

  const refazer = useCallback(async () => {
    const minha = chaveDeAgora.current;
    if (minha === null) throw new Error('O documento não está pronto.');
    setRefazendo(minha);
    // Só o resultado do documento que ainda está na tela é guardado.
    const guardar = (arquivo: File | null) => {
      if (montado.current && chaveDeAgora.current === minha) setResultado({ chave: minha, arquivo });
    };
    try {
      const arquivo = await gerar(minha);
      guardar(arquivo);
      return arquivo;
    } catch (erro) {
      guardar(null);
      throw erro;
    } finally {
      if (montado.current) setRefazendo(null);
    }
  }, []);

  if (chave === null) return { situacao: 'faltando', arquivo: null, refazer };
  if (resultado?.chave !== chave || refazendo === chave) return { situacao: 'preparando', arquivo: null, refazer };
  if (!resultado.arquivo) return { situacao: 'falhou', arquivo: null, refazer };
  return { situacao: 'pronto', arquivo: resultado.arquivo, refazer };
}
