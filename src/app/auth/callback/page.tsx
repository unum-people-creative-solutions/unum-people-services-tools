import type { Metadata } from 'next';
import { Header } from '../../../components/Header';
import { Footer } from '../../../components/Footer';
import { RetornoDoLogin } from './RetornoDoLogin';

export const metadata: Metadata = {
  title: 'Entrando',
  robots: { index: false },
};

export default function CallbackPage() {
  return (
    <div className="flex min-h-screen flex-col bg-ui-bg">
      <Header />
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col items-center justify-center gap-6 px-5 py-10 text-center">
        <RetornoDoLogin />
      </main>
      <Footer />
    </div>
  );
}
