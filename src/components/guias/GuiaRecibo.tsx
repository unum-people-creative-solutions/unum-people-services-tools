import React from 'react';
import { Lista } from './Guia';

/** Guia do Gerador de recibo (S4 AC 5). Server Component: o texto sai no HTML, sem depender de JavaScript. */
export function GuiaRecibo() {
  return (
    <Lista>
      <li>Escreva o nome completo de quem pagou e, se puder, o CPF ou o CNPJ.</li>
      <li>Diga a que se refere o pagamento: o serviço, o produto, o mês ou a parcela.</li>
      <li>Confira o valor em número e por extenso: os dois precisam dizer o mesmo.</li>
      <li>Assine. No celular, assine com o dedo; para uma assinatura digital, assine o PDF no gov.br.</li>
      <li>O recibo comprova o pagamento, mas não substitui a nota fiscal quando ela é obrigatória. O MEI emite nota quando vende para empresa.</li>
    </Lista>
  );
}
