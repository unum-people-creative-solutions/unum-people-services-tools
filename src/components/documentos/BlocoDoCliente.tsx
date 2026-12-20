'use client';

import type React from 'react';
import { ChevronDown } from 'lucide-react';
import { Bloco } from '../ui/Bloco';
import { CampoDoDocumento } from './CampoDoDocumento';
import { digitosDoDocumento, digitosDoTelefone, formatarDocumento, formatarWhatsapp } from '../../utils/documentos/campos';
import type { Cliente } from '../../utils/documentos/partes';

export const LIMITE_DO_ENDERECO_DO_CLIENTE = 150;

type CampoComErro = 'documento' | 'telefone';

/** Os textos do bloco: o orçamento fala do "cliente", o recibo de "quem pagou". */
export interface TextosDoCliente {
  titulo: string;
  nome: string;
  telefone: string;
  maisDados: string;
  documento: string;
  endereco: string;
}

export const TEXTOS_DO_CLIENTE: TextosDoCliente = {
  titulo: 'Para quem é',
  nome: 'Nome do cliente',
  telefone: 'WhatsApp do cliente (opcional)',
  maisDados: 'Mais dados do cliente',
  documento: 'CPF ou CNPJ do cliente (opcional)',
  endereco: 'Endereço do cliente (opcional)',
};

interface BlocoDoClienteProps {
  numero: number;
  cliente: Cliente;
  /** Os rótulos do bloco; o padrão é o do orçamento. */
  textos?: TextosDoCliente;
  onMudar: (parte: Partial<Cliente>) => void;
  erroDe: (campo: CampoComErro) => string | undefined;
  onSair: (campo: CampoComErro) => void;
  /** O que vem no alto do bloco, antes do nome (o atalho do recibo). */
  topo?: React.ReactNode;
}

/** O bloco "Para quem é": nome e WhatsApp à vista, CPF ou CNPJ e endereço dentro de "Mais dados do cliente" (S1 AC 5). */
export function BlocoDoCliente({ numero, cliente, textos = TEXTOS_DO_CLIENTE, onMudar, erroDe, onSair, topo }: BlocoDoClienteProps) {
  return (
    <Bloco numero={numero} titulo={textos.titulo}>
      {topo}
      <CampoDoDocumento
        rotulo={textos.nome}
        tipo="longo"
        valor={cliente.nome}
        onChange={(nome) => onMudar({ nome })}
        maxLength={80}
      />
      <CampoDoDocumento
        rotulo={textos.telefone}
        valor={formatarWhatsapp(cliente.telefone)}
        onChange={(texto) => onMudar({ telefone: digitosDoTelefone(texto) })}
        onBlur={() => onSair('telefone')}
        placeholder="(11) 91234-5678"
        inputMode="tel"
        erro={erroDe('telefone')}
      />
      <details className="group border-t border-ui-line pt-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-ui-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand-blue [&::-webkit-details-marker]:hidden">
          {textos.maisDados}
          <ChevronDown size={18} aria-hidden="true" className="transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-[18px] pt-3">
          <CampoDoDocumento
            rotulo={textos.documento}
            valor={formatarDocumento(cliente.documento)}
            onChange={(texto) => onMudar({ documento: digitosDoDocumento(texto) })}
            onBlur={() => onSair('documento')}
            maxLength={25}
            inputMode="numeric"
            erro={erroDe('documento')}
          />
          <CampoDoDocumento
            rotulo={textos.endereco}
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
