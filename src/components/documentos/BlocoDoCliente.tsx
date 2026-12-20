'use client';

import { ChevronDown } from 'lucide-react';
import { Bloco } from '../ui/Bloco';
import { CampoDoDocumento } from './CampoDoDocumento';
import { digitosDoDocumento, digitosDoTelefone, formatarDocumento, formatarWhatsapp } from '../../utils/documentos/campos';
import type { Cliente } from '../../utils/documentos/partes';

export const LIMITE_DO_ENDERECO_DO_CLIENTE = 150;

type CampoComErro = 'documento' | 'telefone';

interface BlocoDoClienteProps {
  numero: number;
  cliente: Cliente;
  onMudar: (parte: Partial<Cliente>) => void;
  erroDe: (campo: CampoComErro) => string | undefined;
  onSair: (campo: CampoComErro) => void;
}

/** O bloco "Para quem é": nome e WhatsApp à vista, CPF ou CNPJ e endereço dentro de "Mais dados do cliente" (S1 AC 5). */
export function BlocoDoCliente({ numero, cliente, onMudar, erroDe, onSair }: BlocoDoClienteProps) {
  return (
    <Bloco numero={numero} titulo="Para quem é">
      <CampoDoDocumento
        rotulo="Nome do cliente"
        tipo="longo"
        valor={cliente.nome}
        onChange={(nome) => onMudar({ nome })}
        maxLength={80}
      />
      <CampoDoDocumento
        rotulo="WhatsApp do cliente (opcional)"
        valor={formatarWhatsapp(cliente.telefone)}
        onChange={(texto) => onMudar({ telefone: digitosDoTelefone(texto) })}
        onBlur={() => onSair('telefone')}
        placeholder="(11) 91234-5678"
        inputMode="tel"
        erro={erroDe('telefone')}
      />
      <details className="group border-t border-ui-line pt-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-ui-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand-blue [&::-webkit-details-marker]:hidden">
          Mais dados do cliente
          <ChevronDown size={18} aria-hidden="true" className="transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-[18px] pt-3">
          <CampoDoDocumento
            rotulo="CPF ou CNPJ do cliente (opcional)"
            valor={formatarDocumento(cliente.documento)}
            onChange={(texto) => onMudar({ documento: digitosDoDocumento(texto) })}
            onBlur={() => onSair('documento')}
            maxLength={25}
            inputMode="numeric"
            erro={erroDe('documento')}
          />
          <CampoDoDocumento
            rotulo="Endereço do cliente (opcional)"
            tipo="longo"
            valor={cliente.endereco}
            onChange={(endereco) => onMudar({ endereco })}
            maxLength={LIMITE_DO_ENDERECO_DO_CLIENTE}
          />
        </div>
      </details>
    </Bloco>
  );
}
