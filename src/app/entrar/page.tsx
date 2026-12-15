import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '../../components/Header';
import { Footer } from '../../components/Footer';
import { BotaoEntrar } from './BotaoEntrar';

export const metadata: Metadata = {
  title: 'Entrar',
  description: 'Entre no Tools com a sua conta da Unum People, a mesma de todos os nossos produtos.',
};

export default function EntrarPage() {
  return (
    <div className="flex min-h-screen flex-col bg-ui-bg">
      <Header />
      <main className="mx-auto w-full max-w-[480px] flex-1 px-5 py-10">
        <h1 className="m-0 mb-2 text-[28px] font-semibold tracking-[-0.02em] text-ui-ink">
          Entre com a sua conta da Unum People
        </h1>
        <p className="m-0 mb-8 text-base leading-relaxed text-ui-muted">
          É a mesma conta de todos os nossos produtos. As ferramentas continuam abertas para quem não entra.
        </p>
        <div className="flex flex-col items-start gap-4">
          <BotaoEntrar />
          <Link
            href="/criar-conta"
            className="flex min-h-11 items-center text-[15px] font-medium text-ui-brand-blue underline hover:text-ui-brand-purple"
          >
            Criar conta grátis
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
