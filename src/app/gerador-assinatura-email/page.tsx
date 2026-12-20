import type { Metadata } from 'next';
import AssinaturaView from './AssinaturaView';
import { GuiaAssinatura } from '../../components/guias/GuiaAssinatura';

// O título já traz o nome do site; `absolute` evita repetir o sufixo do template do layout raiz.
export const metadata: Metadata = {
  title: {
    absolute: 'Gerador de assinatura de e-mail grátis, para Gmail e Outlook | Unum People Tools',
  },
  description:
    'Crie grátis sua assinatura de e-mail com nome, WhatsApp, redes e a cor do seu negócio. Copie e cole no Gmail, Outlook ou Apple Mail. Sem cadastro.',
};

export default function Page() {
  return (
    <AssinaturaView>
      <GuiaAssinatura />
    </AssinaturaView>
  );
}
