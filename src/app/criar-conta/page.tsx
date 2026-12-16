import type { Metadata } from 'next';
import { Header } from '../../components/Header';
import { Footer } from '../../components/Footer';
import { urlDoTermo } from '../../lib/termo';
import { FormularioDeCadastro } from './FormularioDeCadastro';

export const metadata: Metadata = {
  title: 'Crie sua conta grátis',
  description: 'Crie a sua conta grátis da Unum People e use os mesmos dados em todos os nossos produtos.',
};

export default async function CriarContaPage() {
  const termo = await urlDoTermo();

  return (
    <div className="flex min-h-screen flex-col bg-ui-bg">
      <Header />
      <main className="mx-auto w-full max-w-[480px] flex-1 px-5 py-10">
        <h1 className="m-0 mb-2 text-[28px] font-semibold tracking-[-0.02em] text-ui-ink">Crie sua conta grátis</h1>
        <p className="m-0 mb-8 text-base leading-relaxed text-ui-muted">
          É a mesma conta da Unum People em todos os nossos produtos. Enviamos a senha provisória para o seu e-mail.
        </p>
        <FormularioDeCadastro urlDoTermo={termo} />
      </main>
      <Footer />
    </div>
  );
}
