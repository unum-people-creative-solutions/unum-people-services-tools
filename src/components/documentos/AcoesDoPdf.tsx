'use client';

import React from 'react';
import { Botao } from '../ui/Botao';
import type { PdfPronto } from '../../hooks/usePdfPronto';
import { baixarArquivo } from '../../utils/qr/arquivo';

export const ERRO_AO_COMPARTILHAR = 'Não deu para compartilhar. Use Baixar PDF.';
export const ERRO_AO_GERAR = 'Não deu para gerar o PDF. Tente de novo.';
const PREPARANDO = 'Preparando o PDF…';

interface AcoesDoPdfProps {
  pdf: PdfPronto;
  /** O título do compartilhamento: "Orçamento nº 12". */
  titulo: string;
  /** O texto que vai junto do PDF no compartilhamento e sozinho no WhatsApp. */
  resumo: string;
  /** O `wa.me` com o resumo. */
  linkDoResumo: string;
  /** Compartilhou, baixou ou mandou o resumo (medição `baixou`). */
  aoEnviar: () => void;
}

/** O suporte a compartilhar não muda durante a visita: não há o que assinar. */
const semAssinatura = () => () => undefined;

/** Pergunta ao navegador se ele compartilha um arquivo PDF. */
function podeCompartilharPdf(): boolean {
  try {
    if (typeof navigator.canShare !== 'function') return false;
    return navigator.canShare({ files: [new File([''], 'documento.pdf', { type: 'application/pdf' })] });
  } catch {
    return false;
  }
}

const foiCancelado = (erro: unknown) => (erro as { name?: string } | null)?.name === 'AbortError';

/** "Compartilhar PDF" (só onde o navegador compartilha arquivo), "Baixar PDF" e "Mandar resumo no WhatsApp" (S2 AC 7 a 10). */
export function AcoesDoPdf({ pdf, titulo, resumo, linkDoResumo, aoEnviar }: AcoesDoPdfProps) {
  // No servidor não há `navigator`: lá vale `false`, e o navegador confere depois de montar.
  const podeCompartilhar = React.useSyncExternalStore(semAssinatura, podeCompartilharPdf, () => false);
  const [compartilhando, setCompartilhando] = React.useState(false);
  const compartilhamentoAberto = React.useRef(false);
  const [erro, setErro] = React.useState<string | null>(null);

  const faltando = pdf.situacao === 'faltando';
  const preparando = pdf.situacao === 'preparando';
  const mensagem = erro ?? (pdf.situacao === 'falhou' ? ERRO_AO_GERAR : null);

  // Sem `await` antes de `share`: o navegador conta o toque da pessoa só até a primeira espera.
  const compartilhar = () => {
    const arquivo = pdf.arquivo;
    if (!arquivo || compartilhamentoAberto.current) return;
    compartilhamentoAberto.current = true;
    setErro(null);
    setCompartilhando(true);
    let promessa: Promise<void>;
    try {
      promessa = navigator.share({ files: [arquivo], title: titulo, text: resumo });
    } catch (e) {
      promessa = Promise.reject(e);
    }
    promessa
      .then(aoEnviar)
      .catch((e) => {
        // Cancelar o compartilhamento não é falha.
        if (!foiCancelado(e)) setErro(ERRO_AO_COMPARTILHAR);
      })
      .finally(() => {
        compartilhamentoAberto.current = false;
        setCompartilhando(false);
      });
  };

  const baixar = async () => {
    setErro(null);
    let arquivo = pdf.situacao === 'pronto' ? pdf.arquivo : null;
    if (!arquivo) {
      // O PDF que não saiu é desenhado de novo no toque; se falha outra vez, a mensagem continua.
      if (pdf.situacao !== 'falhou') return;
      try {
        arquivo = await pdf.refazer();
      } catch {
        return;
      }
    }
    try {
      baixarArquivo(arquivo, arquivo.name);
    } catch {
      setErro(ERRO_AO_GERAR);
      return;
    }
    aoEnviar();
  };

  const mandarResumo = () => {
    window.open(linkDoResumo, '_blank', 'noopener');
    aoEnviar();
  };

  return (
    <div className="flex flex-col gap-2.5">
      {podeCompartilhar && (
        <Botao retangular className="w-full" disabled={pdf.situacao !== 'pronto' || compartilhando} onClick={compartilhar}>
          {preparando ? PREPARANDO : 'Compartilhar PDF'}
        </Botao>
      )}
      <Botao
        variante={podeCompartilhar ? 'contorno' : 'principal'}
        retangular
        className="w-full"
        disabled={faltando || preparando}
        onClick={baixar}
      >
        {preparando ? PREPARANDO : 'Baixar PDF'}
      </Botao>
      <Botao
        variante="contorno"
        retangular
        className="w-full !border-ui-ok !text-ui-ok hover:!border-ui-ok"
        disabled={faltando}
        onClick={mandarResumo}
      >
        Mandar resumo no WhatsApp
      </Botao>
      {mensagem && (
        <p role="alert" className="m-0 text-sm font-medium leading-[1.45] text-ui-erro">
          {mensagem}
        </p>
      )}
    </div>
  );
}
