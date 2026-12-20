'use client';

import React from 'react';
import { Botao } from '../ui/Botao';
import { Bloco } from '../ui/Bloco';
import { CampoDoDocumento } from './CampoDoDocumento';
import { digitosDoDocumento, digitosDoTelefone, formatarDocumento, formatarWhatsapp } from '../../utils/documentos/campos';
import { reduzirLogo } from '../../utils/documentos/logo';
import type { Negocio } from '../../utils/documentos/negocio';
import { iniciais } from '../../utils/assinatura/iniciais';
import { ehAndroid, ErroDoLogo, ERRO_LOGO_LEITURA, lerLogo } from '../../utils/qr/logo';

export const LIMITES_DO_NEGOCIO = { nome: 80, email: 120, endereco: 150, pix: 77 } as const;

type CampoComErro = 'documento' | 'telefone' | 'email';

interface BlocoDoNegocioProps {
  numero: number;
  negocio: Negocio;
  /** Mostra o resumo com "Editar" no lugar dos campos. */
  resumido: boolean;
  onEditar: () => void;
  onMudar: (parte: Partial<Negocio>) => void;
  /** O erro de cada campo, só quando já é hora de mostrar. */
  erroDe: (campo: CampoComErro) => string | undefined;
  onSair: (campo: CampoComErro) => void;
  /** A frase embaixo do bloco ("Fica guardado neste aparelho para os próximos ..."). */
  ajuda: string;
}

// O suporte não muda durante a visita: no servidor vale `false` e o navegador confere depois de montar.
const semAssinatura = () => () => undefined;

function Marca({ negocio, tamanho }: { negocio: Negocio; tamanho: 'resumo' | 'campos' }) {
  const lado = tamanho === 'resumo' ? 'size-12' : 'size-14';
  return negocio.logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- é uma data URL do aparelho, o `next/image` não otimiza
    <img
      src={negocio.logo.dataUrl}
      alt="Logo do negócio"
      className={`${lado} flex-none rounded-[10px] border border-ui-line bg-ui-bg object-contain`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${lado} flex flex-none items-center justify-center rounded-[10px] border border-[#ead8c8] bg-[#f3e9df] text-[15px] font-bold text-[#8a4b2a]`}
    >
      {iniciais(negocio.nome)}
    </span>
  );
}

/** Escolher, trocar ou tirar o logo: a imagem é lida uma vez e guardada reduzida (PNG de até 400 px). */
function LogoDoNegocio({ negocio, onMudar }: Pick<BlocoDoNegocioProps, 'negocio' | 'onMudar'>) {
  const entrada = React.useRef<HTMLInputElement>(null);
  const [erro, setErro] = React.useState<string | null>(null);
  const android = React.useSyncExternalStore(semAssinatura, ehAndroid, () => false);

  const escolhido = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    setErro(null);
    try {
      onMudar({ logo: reduzirLogo(await lerLogo(arquivo)) });
    } catch (e) {
      setErro(e instanceof ErroDoLogo ? e.message : ERRO_LOGO_LEITURA);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={entrada}
        type="file"
        aria-label="Escolher a imagem do logo"
        // Sem `accept` no Android: o seletor de fotos de lá perde a leitura do arquivo (lp-builder #191).
        accept={android ? undefined : 'image/*'}
        className="hidden"
        onChange={(e) => {
          const campo = e.target;
          // Permite escolher o mesmo arquivo de novo depois de um erro.
          void escolhido(campo.files?.[0]).finally(() => {
            campo.value = '';
          });
        }}
      />
      {negocio.logo ? (
        <div className="flex items-center gap-3">
          <Marca negocio={negocio} tamanho="campos" />
          <div className="flex flex-wrap gap-2">
            <Botao variante="contorno" retangular className="!min-h-10 !px-3.5 !text-sm" onClick={() => entrada.current?.click()}>
              Trocar logo
            </Botao>
            <Botao
              variante="contorno"
              retangular
              className="!min-h-10 !px-3.5 !text-sm"
              onClick={() => {
                setErro(null);
                onMudar({ logo: null });
              }}
            >
              Tirar logo
            </Botao>
          </div>
        </div>
      ) : (
        <Botao variante="contorno" retangular onClick={() => entrada.current?.click()}>
          Escolher logo (opcional)
        </Botao>
      )}
      {erro && (
        <p role="alert" className="m-0 text-[13px] font-medium leading-[1.45] text-ui-erro">
          {erro}
        </p>
      )}
    </div>
  );
}

/** O bloco "Seu negócio": o resumo do que está guardado, ou os campos (S1 AC 3 e 4). */
export function BlocoDoNegocio({ numero, negocio, resumido, onEditar, onMudar, erroDe, onSair, ajuda }: BlocoDoNegocioProps) {
  return (
    <Bloco numero={numero} titulo="Seu negócio">
      {resumido ? (
        <div className="flex items-center gap-3 rounded-[10px] border border-ui-line p-3">
          <Marca negocio={negocio} tamanho="resumo" />
          <div className="flex min-w-0 flex-1 flex-col">
            <strong className="truncate text-[15px] font-semibold text-ui-ink">{negocio.nome}</strong>
            {negocio.telefone !== '' && <small className="text-[13px] text-ui-muted">{formatarWhatsapp(negocio.telefone)}</small>}
          </div>
          <Botao variante="contorno" retangular className="!min-h-10 flex-none !px-3.5 !text-sm" onClick={onEditar}>
            Editar
          </Botao>
        </div>
      ) : (
        <>
          <CampoDoDocumento
            rotulo="Nome do negócio"
            tipo="longo"
            valor={negocio.nome}
            onChange={(nome) => onMudar({ nome })}
            maxLength={LIMITES_DO_NEGOCIO.nome}
            autoComplete="organization"
          />
          <CampoDoDocumento
            rotulo="CPF ou CNPJ (opcional)"
            valor={formatarDocumento(negocio.documento)}
            onChange={(texto) => onMudar({ documento: digitosDoDocumento(texto) })}
            onBlur={() => onSair('documento')}
            maxLength={25}
            inputMode="numeric"
            erro={erroDe('documento')}
          />
          <CampoDoDocumento
            rotulo="WhatsApp (opcional)"
            valor={formatarWhatsapp(negocio.telefone)}
            onChange={(texto) => onMudar({ telefone: digitosDoTelefone(texto) })}
            onBlur={() => onSair('telefone')}
            placeholder="(11) 98765-4321"
            inputMode="tel"
            autoComplete="tel-national"
            erro={erroDe('telefone')}
          />
          <CampoDoDocumento
            rotulo="E-mail (opcional)"
            tipo="longo"
            valor={negocio.email}
            onChange={(email) => onMudar({ email })}
            onBlur={() => onSair('email')}
            maxLength={LIMITES_DO_NEGOCIO.email}
            inputMode="email"
            autoComplete="email"
            erro={erroDe('email')}
          />
          <CampoDoDocumento
            rotulo="Endereço (opcional)"
            tipo="longo"
            valor={negocio.endereco}
            onChange={(endereco) => onMudar({ endereco })}
            maxLength={LIMITES_DO_NEGOCIO.endereco}
            autoComplete="street-address"
          />
          <CampoDoDocumento
            rotulo="Chave Pix (opcional)"
            tipo="longo"
            valor={negocio.pix}
            onChange={(pix) => onMudar({ pix })}
            maxLength={LIMITES_DO_NEGOCIO.pix}
          />
          <LogoDoNegocio negocio={negocio} onMudar={onMudar} />
        </>
      )}
      <p className="m-0 text-[13px] leading-[1.45] text-ui-muted">{ajuda}</p>
    </Bloco>
  );
}
