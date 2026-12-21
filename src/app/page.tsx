import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { BarChart3, ChevronRight, CircleDollarSign, FileText, IdCard, Link2, Mail, Megaphone, MessageCircle, QrCode, ReceiptText } from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { ConviteDaHome, VisitaDaHome } from '../components/MedicaoDaHome';

export const metadata: Metadata = {
  title: { absolute: 'Unum People Tools — ferramentas grátis para o seu negócio crescer' },
  description:
    'Ferramentas grátis para MEI e pequenos negócios: QR code, link do WhatsApp, link na bio, cartão de visita digital, quanto cobrar, se vale a pena anunciar e quais serviços compensam.',
};

type Cartao = { nome: string; frase: string; href: string; icone: typeof QrCode };

const venderNoWhatsapp: Cartao[] = [
  {
    nome: 'Gerador de QR code',
    frase: 'Crie o QR do seu Pix, WhatsApp, Instagram ou Wi-Fi. Grátis e não expira.',
    href: '/gerador-qr-code',
    icone: QrCode,
  },
  {
    nome: 'Link do WhatsApp com mensagem',
    frase: 'Crie o link para o cliente te chamar com a mensagem já escrita. Grátis e não expira.',
    href: '/gerador-link-whatsapp',
    icone: MessageCircle,
  },
];

const suaPaginaESeuCartao: Cartao[] = [
  {
    nome: 'Link na bio',
    frase: 'Uma página com todos os seus links para pôr no Instagram. Grátis.',
    href: '/link-na-bio',
    icone: Link2,
  },
  {
    nome: 'Cartão de visita digital',
    frase: 'Seu contato num link e num QR code: o cliente salva no celular com um toque. Grátis.',
    href: '/cartao-de-visita-digital',
    icone: IdCard,
  },
];

const emailProfissional: Cartao[] = [
  {
    nome: 'Assinatura de e-mail',
    frase: 'Monte sua assinatura com WhatsApp e redes e cole no Gmail ou no Outlook. Grátis.',
    href: '/gerador-assinatura-email',
    icone: Mail,
  },
];

const contasDoNegocio: Cartao[] = [
  {
    nome: 'Quanto cobrar pelo serviço',
    frase: 'Descubra o menor preço sem prejuízo e quanto sobra no bolso.',
    href: '/simulador-precificacao',
    icone: CircleDollarSign,
  },
  {
    nome: 'Vale a pena anunciar?',
    frase: 'Veja quantas vendas pagam o anúncio antes de gastar.',
    href: '/calculadora-viabilidade',
    icone: Megaphone,
  },
  {
    nome: 'Quais serviços compensam',
    frase: 'Compare o que dá lucro com o que dá trabalho demais.',
    href: '/portfolio-analises',
    icone: BarChart3,
  },
];

const orcamentoERecibo: Cartao[] = [
  {
    nome: 'Gerador de orçamento',
    frase: 'Monte o orçamento e mande em PDF pelo WhatsApp. Grátis e sem cadastro.',
    href: '/gerador-de-orcamento',
    icone: FileText,
  },
  {
    nome: 'Gerador de recibo',
    frase: 'Faça o recibo com o valor por extenso e mande em PDF pelo WhatsApp. Grátis e sem cadastro.',
    href: '/gerador-de-recibo',
    icone: ReceiptText,
  },
];

function GrupoDeFerramentas({ id, titulo, cartoes }: { id: string; titulo: string; cartoes: Cartao[] }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="m-0 text-xs font-semibold uppercase tracking-[0.12em] text-ui-muted">
        {titulo}
      </h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {cartoes.map(({ nome, frase, href, icone: Icone }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-11 items-center gap-3.5 rounded-xl border border-ui-line bg-ui-bg p-4 text-ui-ink no-underline shadow-[0_1px_2px_rgb(20_20_43/0.06)] hover:border-ui-line-strong"
          >
            <span
              aria-hidden="true"
              className="flex size-11 flex-none items-center justify-center rounded-[10px] bg-[#eef0fb] text-ui-brand-blue"
            >
              <Icone size={22} strokeWidth={2} />
            </span>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-base font-semibold tracking-[-0.01em]">{nome}</span>
              <span className="text-sm leading-[1.45] text-ui-muted">{frase}</span>
            </span>
            <ChevronRight size={18} aria-hidden="true" className="flex-none text-ui-line-strong" />
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-ui-surface text-ui-ink">
      <VisitaDaHome />
      <Header />

      <main className="flex-1">
        <section className="bg-ui-canvas">
          <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-3 px-5 pb-9 pt-6 md:pb-14 md:pt-10">
            <h1 className="m-0 text-4xl font-bold leading-[1.1] tracking-[-0.035em] text-white md:text-[52px]">
              Unum People{' '}
              <span className="bg-[linear-gradient(90deg,#4d7cff_0%,#b06cff_55%,#ff7a45_100%)] bg-clip-text text-transparent">
                Tools
              </span>
            </h1>
            <p className="m-0 text-lg leading-[1.45] text-white md:text-xl">
              Ferramentas grátis para o seu negócio crescer.
            </p>
            <p className="m-0 text-sm leading-normal text-ui-muted-on-canvas">
              Sem cadastro, menos no Link na bio e no Cartão de visita, que pedem conta grátis. O que você digita fica neste aparelho.
            </p>
          </div>
        </section>

        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-8 px-5 pb-2 pt-7 md:pt-10">
          <GrupoDeFerramentas id="g-whatsapp" titulo="Vender no WhatsApp" cartoes={venderNoWhatsapp} />
          <GrupoDeFerramentas id="g-pagina" titulo="Sua página e seu cartão" cartoes={suaPaginaESeuCartao} />
          <GrupoDeFerramentas id="g-email" titulo="E-mail profissional" cartoes={emailProfissional} />
          <GrupoDeFerramentas id="g-contas" titulo="Contas do negócio" cartoes={contasDoNegocio} />
          <GrupoDeFerramentas id="g-orcamento" titulo="Orçamento e recibo" cartoes={orcamentoERecibo} />

          <section className="flex flex-col gap-2.5 rounded-xl border border-ui-line bg-ui-bg p-5">
            <h2 className="m-0 text-base font-semibold">Feitas para quem toca o próprio negócio</h2>
            <p className="m-0 text-sm leading-[1.55] text-ui-muted">
              Contas simples, explicadas passo a passo, para MEI, autônomos e pequenos negócios. Funcionam no celular.
            </p>
          </section>

          <ConviteDaHome />
        </div>
      </main>

      <Footer />
    </div>
  );
}
