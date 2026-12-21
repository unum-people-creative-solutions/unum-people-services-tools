'use client';

import React from 'react';
import { useMedicao, type Ferramenta } from '../../hooks/useMedicao';
import Image from 'next/image';
import { Header } from '../Header';
import { Footer } from '../Footer';
import { Convite } from '../ui/Convite';
import { Recolhivel } from '../ui/Recolhivel';

// As duas páginas de convite ao Bio ("Link na bio" e "Cartão de visita digital") têm o mesmo desenho e
// mudam só o texto: este componente é o desenho, e cada `page.tsx` traz o texto.

const BIO = 'https://bio.unumpeople.com.br';

/** O endereço de um botão: o cadastro (`/criar`) ou o painel (`/`) do Bio, com o UTM da página. */
export function enderecoDoBio(destino: 'criar' | 'painel', campanha: string): string {
  const url = new URL(destino === 'criar' ? `${BIO}/criar` : `${BIO}/`);
  url.searchParams.set('utm_source', 'tools');
  url.searchParams.set('utm_medium', 'convite');
  url.searchParams.set('utm_campaign', campanha);
  return url.toString();
}

export interface ConteudoDaPaginaDoBio {
  titulo: string;
  frase: string;
  /** O texto do botão que leva ao cadastro. */
  botaoCriar: string;
  /** `utm_campaign` dos dois botões. */
  campanha: string;
  /** A ferramenta da medição de uso. */
  ferramenta: Extract<Ferramenta, 'link-na-bio' | 'cartao-de-visita'>;
  imagem: { src: string; alt: string };
  passos: string[];
  perguntas: { pergunta: string; resposta: string }[];
  /** A linha de baixo, com o link para a outra página. */
  outraPagina: { texto: string; link: string; href: string };
}

const botaoBase =
  'inline-flex min-h-12 items-center justify-center rounded-full px-[22px] text-base font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand-blue';
const botaoPrincipal = `${botaoBase} bg-ui-brand-blue text-white hover:bg-ui-brand-purple`;
const botaoContorno = `${botaoBase} border-[1.5px] border-ui-brand-blue bg-ui-bg text-ui-brand-blue hover:border-ui-brand-purple hover:text-ui-brand-purple`;

export function PaginaDoBio({ conteudo }: { conteudo: ConteudoDaPaginaDoBio }) {
  const { titulo, frase, botaoCriar, campanha, ferramenta, imagem, passos, perguntas, outraPagina } = conteudo;
  const { marcar } = useMedicao(ferramenta);

  React.useEffect(() => {
    marcar('visita');
  }, [marcar]);

  // Um convite por carregamento (o `useMedicao` descarta o repetido): clique esquerdo ou do meio.
  const convidou = () => marcar('convite');
  const convidouComOMeio = (e: React.MouseEvent) => {
    if (e.button === 1) marcar('convite');
  };

  return (
    <div className="flex min-h-screen flex-col bg-ui-surface text-ui-ink">
      <Header ferramenta larguraDaFerramenta="larga" />

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-8 px-5 pb-10 pt-2">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2 md:items-center md:gap-10">
          <div className="flex min-w-0 flex-col gap-4">
            <h1 className="m-0 text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-ui-ink md:text-4xl">
              {titulo}
            </h1>
            <p className="m-0 text-base leading-normal text-ui-muted">{frase}</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a
                href={enderecoDoBio('criar', campanha)}
                onClick={convidou}
                onAuxClick={convidouComOMeio}
                className={botaoPrincipal}
              >
                {botaoCriar}
              </a>
              <a
                href={enderecoDoBio('painel', campanha)}
                onClick={convidou}
                onAuxClick={convidouComOMeio}
                className={botaoContorno}
              >
                Já tenho conta na Unum
              </a>
            </div>
          </div>

          <Image
            src={imagem.src}
            alt={imagem.alt}
            width={390}
            height={844}
            className="mx-auto h-auto w-full max-w-[280px] rounded-2xl border border-ui-line shadow-[0_1px_2px_rgb(20_20_43/0.06)] md:max-w-[320px]"
          />
        </div>

        <section aria-labelledby="como-funciona" className="flex max-w-[62ch] flex-col gap-3">
          <h2 id="como-funciona" className="m-0 text-lg font-semibold text-ui-ink">
            Como funciona
          </h2>
          <ol className="m-0 list-decimal space-y-2 pl-5 text-base leading-relaxed text-ui-ink">
            {passos.map((passo) => (
              <li key={passo}>{passo}</li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="perguntas-frequentes" className="flex max-w-[62ch] flex-col gap-3">
          <h2 id="perguntas-frequentes" className="m-0 text-lg font-semibold text-ui-ink">
            Perguntas frequentes
          </h2>
          <div className="flex flex-col gap-3">
            {perguntas.map(({ pergunta, resposta }) => (
              <Recolhivel key={pergunta} titulo={pergunta} variante="cartao" seta>
                <p className="m-0 text-base leading-relaxed text-ui-muted">{resposta}</p>
              </Recolhivel>
            ))}
          </div>
        </section>

        <Convite texto={outraPagina.texto} link={outraPagina.link} href={outraPagina.href} />
      </main>

      <Footer />
    </div>
  );
}
