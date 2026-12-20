import React from 'react';
import { Lista } from './Guia';

/** Guia do Gerador de orçamento (S4 AC 5). Server Component: o texto sai no HTML, sem depender de JavaScript. */
export function GuiaOrcamento() {
  return (
    <Lista>
      <li>Descreva o serviço com detalhe: o que está incluído e o que não está.</li>
      <li>Ponha validade curta. O preço do material muda, e o prazo ajuda o cliente a decidir.</li>
      <li>Diga como o cliente paga e quando: entrada, parcelas, Pix.</li>
      <li>Mande no mesmo dia em que o cliente pediu.</li>
      <li>Se ele não responder em 2 dias, mande uma mensagem curta perguntando se ficou alguma dúvida.</li>
    </Lista>
  );
}
