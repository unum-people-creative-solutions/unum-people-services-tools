import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { GuiaAssinatura } from '../GuiaAssinatura';
import { topico } from './regras';

describe('GuiaAssinatura (S4 AC 5)', () => {
  it('[C85] é um Server Component: sem "use client" e renderiza com renderToStaticMarkup', () => {
    const fonte = readFileSync(path.join(process.cwd(), 'src/components/guias/GuiaAssinatura.tsx'), 'utf8');
    expect(fonte).not.toMatch(/['"]use client['"]/);
    const html = renderToStaticMarkup(<GuiaAssinatura />);
    expect(html).toContain('Uma boa assinatura');
    expect(html).toContain('Se a imagem ou os ícones não aparecerem');
  });

  it('[C85] "Uma boa assinatura" traz as três dicas', () => {
    render(<GuiaAssinatura />);
    const dicas = within(topico('Uma boa assinatura')).getAllByRole('listitem');
    expect(dicas.map((d) => d.textContent)).toEqual([
      'Use o nome que o cliente conhece: o seu ou o do negócio.',
      'Ponha só os contatos que você atende. Dois ou três bastam.',
      'Mande um e-mail de teste para você mesmo e veja no celular antes de usar.',
    ]);
  });

  it('[C85] "Se a imagem ou os ícones não aparecerem" traz a frase do Outlook', () => {
    render(<GuiaAssinatura />);
    expect(
      within(topico('Se a imagem ou os ícones não aparecerem')).getByText(
        'O Outlook pode pedir ao cliente para baixar as imagens. Por isso o nome e os contatos são texto: eles aparecem sempre.',
      ),
    ).toBeInTheDocument();
  });

  it('[C85] os tópicos vêm na ordem: dicas, imagens e perguntas', () => {
    render(<GuiaAssinatura />);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Uma boa assinatura',
      'Se a imagem ou os ícones não aparecerem',
      'Perguntas frequentes',
    ]);
  });

  it('[C86] as três perguntas têm a resposta do plano, na ordem', () => {
    render(<GuiaAssinatura />);
    const faq = topico('Perguntas frequentes');
    expect(within(faq).getAllByRole('term').map((t) => t.textContent)).toEqual([
      'É grátis?',
      'Por que não posso enviar o logo do meu computador?',
      'Meus dados vão para a Unum?',
    ]);
    expect(within(faq).getAllByRole('definition').map((d) => d.textContent)).toEqual([
      'Sim. Sem cadastro, sem anúncio e sem marca da Unum na sua assinatura.',
      'A assinatura leva a imagem por um endereço da internet. O Gmail não aceita imagem guardada dentro da assinatura: ela passa do tamanho máximo. Use a imagem do seu site ou as iniciais.',
      'Não. A assinatura é montada no seu navegador e fica guardada só neste aparelho.',
    ]);
  });
});
