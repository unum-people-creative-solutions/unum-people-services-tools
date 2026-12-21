'use client';

import { Bloco } from '../ui/Bloco';
import { CampoDoDocumento } from '../documentos/CampoDoDocumento';
import { LIMITES_DO_RECIBO } from '../../utils/recibo/armazenamento';
import type { Assinatura } from '../../utils/recibo/assinatura';
import { QuadroDaAssinatura } from './QuadroDaAssinatura';

interface BlocoDaAssinaturaProps {
  numero: number;
  assinante: string;
  onMudarAssinante: (assinante: string) => void;
  onAssinar: (assinatura: Assinatura | null) => void;
}

/** O bloco "Assinatura": o nome de quem assina e o quadro para assinar com o dedo (S1 AC 7). */
export function BlocoDaAssinatura({ numero, assinante, onMudarAssinante, onAssinar }: BlocoDaAssinaturaProps) {
  return (
    <Bloco numero={numero} titulo="Assinatura">
      <div className="flex flex-col gap-1.5">
        <CampoDoDocumento
          rotulo="Nome de quem assina (opcional)"
          tipo="longo"
          valor={assinante}
          onChange={onMudarAssinante}
          maxLength={LIMITES_DO_RECIBO.assinante}
        />
        <p className="m-0 text-[13px] leading-[1.45] text-ui-muted">Em branco, o recibo sai com o nome do negócio.</p>
      </div>
      <QuadroDaAssinatura onMudar={onAssinar} />
    </Bloco>
  );
}
