import type { Metadata } from 'next';
import { PaginaDoBio } from '../../components/bio/PaginaDoBio';

// O título já traz o nome do site; `absolute` evita repetir o sufixo do template do layout raiz.
export const metadata: Metadata = {
  title: { absolute: 'Link na bio grátis: sua página de links | Unum People Tools' },
  description:
    'Crie grátis sua página de links para a bio do Instagram e do TikTok: WhatsApp, Pix, endereço e redes num link só. Com cartão de visita digital.',
};

export default function Page() {
  return (
    <PaginaDoBio
      conteudo={{
        titulo: 'Link na bio grátis',
        frase:
          'Uma página com tudo o que o cliente precisa: WhatsApp, Pix, endereço, redes e o seu cartão de visita. Num link só, para pôr no Instagram.',
        botaoCriar: 'Criar minha página grátis',
        campanha: 'link-na-bio',
        ferramenta: 'link-na-bio',
        imagem: { src: '/exemplos/exemplo-links.png', alt: 'Exemplo de página de links no celular' },
        passos: [
          'Crie sua conta grátis e escolha o endereço: unumbio.app/seunome.',
          'Ponha seus links, o WhatsApp, o Pix e o endereço. Escolha as cores.',
          'Copie o link e cole na bio do Instagram.',
        ],
        perguntas: [
          { pergunta: 'É grátis?', resposta: 'Sim. A página e o cartão de visita são grátis e não expiram.' },
          {
            pergunta: 'Preciso de conta?',
            resposta: 'Sim, uma conta grátis da Unum People. Se você já tem conta na Unum, entra com ela e ativa a página.',
          },
          {
            pergunta: 'Posso mudar depois?',
            resposta: 'Sim. Você muda links, cores e dados quando quiser. O link e o QR code continuam os mesmos.',
          },
          {
            pergunta: 'Tem anúncio na minha página?',
            resposta: 'Não. A página mostra só a linha “Feito com Unum Bio” no rodapé.',
          },
        ],
        outraPagina: {
          texto: 'Quer um cartão de visita? Ele já vem junto:',
          link: 'veja o cartão de visita digital',
          href: '/cartao-de-visita-digital',
        },
      }}
    />
  );
}
