import type { Metadata } from 'next';
import OrcamentoView from './OrcamentoView';
import { GuiaOrcamento } from '../../components/guias/GuiaOrcamento';

// O título já traz o nome do site; `absolute` evita repetir o sufixo do template do layout raiz.
export const metadata: Metadata = {
  title: {
    absolute: 'Gerador de orçamento grátis: orçamento online em PDF | Unum People Tools',
  },
  description:
    'Faça orçamento online grátis: seus dados, os itens, o total e a validade. Baixe em PDF ou mande pelo WhatsApp. Sem cadastro.',
};

export default function Page() {
  return (
    <OrcamentoView>
      <GuiaOrcamento />
    </OrcamentoView>
  );
}
