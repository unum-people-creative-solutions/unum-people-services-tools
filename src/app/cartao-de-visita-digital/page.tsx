import type { Metadata } from 'next';
import { PaginaDoBio } from '../../components/bio/PaginaDoBio';

// O título já traz o nome do site; `absolute` evita repetir o sufixo do template do layout raiz.
export const metadata: Metadata = {
  title: { absolute: 'Cartão de visita digital grátis, com QR code | Unum People Tools' },
  description:
    'Crie grátis seu cartão de visita digital: o cliente salva seu contato no celular com um toque. Com QR code e plaquinha para imprimir.',
};

export default function Page() {
  return (
    <PaginaDoBio
      conteudo={{
        titulo: 'Cartão de visita digital grátis',
        frase:
          'Seu nome, sua profissão, telefone, WhatsApp, e-mail e site num link e num QR code. Quem recebe salva você nos contatos com um toque.',
        botaoCriar: 'Criar meu cartão grátis',
        campanha: 'cartao-de-visita',
        ferramenta: 'cartao-de-visita',
        imagem: { src: '/exemplos/exemplo-cartao.png', alt: 'Exemplo de cartão de visita digital no celular' },
        passos: [
          'Crie sua conta grátis e escolha o endereço.',
          'Preencha cargo, empresa, telefone, e-mail e site.',
          'Mande o link pelo WhatsApp, mostre o QR code no celular ou imprima a plaquinha para o balcão.',
        ],
        perguntas: [
          { pergunta: 'É grátis?', resposta: 'Sim. O cartão e a página de links são grátis e não expiram.' },
          {
            pergunta: 'Como a pessoa salva meu contato?',
            resposta:
              'Ela abre o seu cartão e toca em “Salvar contato”. No iPhone, o contato abre pronto para salvar. No Android, ela abre o arquivo baixado.',
          },
          {
            pergunta: 'Preciso imprimir?',
            resposta:
              'Não. Você manda o link ou mostra o QR code na tela. Se quiser, o painel gera a plaquinha para imprimir em A6 ou A4.',
          },
          {
            pergunta: 'Preciso de conta?',
            resposta: 'Sim, uma conta grátis da Unum People. Se você já tem conta na Unum, entra com ela e ativa o cartão.',
          },
        ],
        outraPagina: {
          texto: 'Seu cartão também tem uma página de links:',
          link: 'veja o link na bio',
          href: '/link-na-bio',
        },
      }}
    />
  );
}
