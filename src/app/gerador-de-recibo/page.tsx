import type { Metadata } from 'next';
import ReciboView from './ReciboView';
import { GuiaRecibo } from '../../components/guias/GuiaRecibo';

// O título já traz o nome do site; `absolute` evita repetir o sufixo do template do layout raiz.
export const metadata: Metadata = {
  title: {
    absolute: 'Gerador de recibo grátis: recibo de pagamento em PDF | Unum People Tools',
  },
  description:
    'Faça recibo de pagamento grátis, com o valor por extenso automático, CPF ou CNPJ e assinatura. Baixe em PDF ou mande pelo WhatsApp. Sem cadastro.',
};

export default function Page() {
  return (
    <ReciboView>
      <GuiaRecibo />
    </ReciboView>
  );
}
