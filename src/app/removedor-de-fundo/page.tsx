import type { Metadata } from 'next';
import RemovedorView from './RemovedorView';
import { GuiaRemovedorFundo } from '../../components/guias/GuiaRemovedorFundo';

// O título já traz o nome do site; `absolute` evita repetir o sufixo do template do layout raiz.
export const metadata: Metadata = {
  title: { absolute: 'Removedor de fundo de imagem grátis | Unum People Tools' },
  description: 'Tire o fundo da foto do produto, do logo ou da sua foto, grátis e direto do celular.',
};

export default function Page() {
  return (
    <RemovedorView>
      <GuiaRemovedorFundo />
    </RemovedorView>
  );
}
