import React from 'react';
import { Guia, Topico, Lista, Perguntas } from './Guia';

/** Guia do Gerador de assinatura de e-mail (S4 AC 5). Server Component: o texto sai no HTML, sem depender de JavaScript. */
export function GuiaAssinatura() {
  return (
    <Guia titulo="Dicas e respostas sobre a assinatura">
      <Topico titulo="Uma boa assinatura">
        <Lista>
          <li>Use o nome que o cliente conhece: o seu ou o do negócio.</li>
          <li>Ponha só os contatos que você atende. Dois ou três bastam.</li>
          <li>Mande um e-mail de teste para você mesmo e veja no celular antes de usar.</li>
        </Lista>
      </Topico>

      <Topico titulo="Se a imagem ou os ícones não aparecerem">
        <p>
          O Outlook pode pedir ao cliente para baixar as imagens. Por isso o nome e os contatos são texto: eles
          aparecem sempre.
        </p>
      </Topico>

      <Topico titulo="Perguntas frequentes">
        <Perguntas
          itens={[
            {
              pergunta: 'É grátis?',
              resposta: 'Sim. Sem cadastro, sem anúncio e sem marca da Unum na sua assinatura.',
            },
            {
              pergunta: 'Por que não posso enviar o logo do meu computador?',
              resposta:
                'A assinatura leva a imagem por um endereço da internet. O Gmail não aceita imagem guardada dentro da assinatura: ela passa do tamanho máximo. Use a imagem do seu site ou as iniciais.',
            },
            {
              pergunta: 'Meus dados vão para a Unum?',
              resposta: 'Não. A assinatura é montada no seu navegador e fica guardada só neste aparelho.',
            },
          ]}
        />
      </Topico>
    </Guia>
  );
}
