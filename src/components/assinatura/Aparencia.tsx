'use client';

import React from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { CORES_DA_ASSINATURA } from '../../utils/assinatura/cores';
import type { Aparencia as Escolhas, Imagem, Modelo } from '../../utils/assinatura/html';

const MODELOS: { valor: Modelo; nome: string; desenho: React.ReactNode }[] = [
  {
    valor: 'classico',
    nome: 'Clássico',
    desenho: (
      <>
        <circle cx="12" cy="14" r="9" fill="#c9cbe0" />
        <rect x="25" y="4" width="2" height="32" fill="#0a1c82" />
        <rect x="31" y="6" width="30" height="5" rx="2" fill="#0a1c82" />
        <rect x="31" y="15" width="36" height="3" rx="1.5" fill="#c9cbe0" />
        <rect x="31" y="22" width="28" height="3" rx="1.5" fill="#c9cbe0" />
        <rect x="31" y="29" width="32" height="3" rx="1.5" fill="#c9cbe0" />
      </>
    ),
  },
  {
    valor: 'empilhado',
    nome: 'Empilhado',
    desenho: (
      <>
        <circle cx="12" cy="8" r="7" fill="#c9cbe0" />
        <rect x="4" y="17" width="64" height="2" fill="#0a1c82" />
        <rect x="4" y="22" width="30" height="5" rx="2" fill="#0a1c82" />
        <rect x="4" y="30" width="44" height="3" rx="1.5" fill="#c9cbe0" />
        <rect x="4" y="36" width="36" height="3" rx="1.5" fill="#c9cbe0" />
      </>
    ),
  },
  {
    valor: 'compacto',
    nome: 'Compacto',
    desenho: (
      <>
        <rect x="4" y="10" width="24" height="5" rx="2" fill="#0a1c82" />
        <rect x="31" y="11" width="36" height="3" rx="1.5" fill="#c9cbe0" />
        <rect x="4" y="20" width="64" height="3" rx="1.5" fill="#c9cbe0" />
        <rect x="4" y="27" width="40" height="3" rx="1.5" fill="#c9cbe0" />
      </>
    ),
  },
];

const IMAGENS: { valor: Imagem; nome: string }[] = [
  { valor: 'iniciais', nome: 'Iniciais do nome' },
  { valor: 'internet', nome: 'Imagem da internet' },
  { valor: 'nenhuma', nome: 'Sem imagem' },
];

const legenda = 'mb-2 p-0 text-[15px] font-medium text-ui-ink';
const foco = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ui-brand-blue';

interface AparenciaProps {
  escolhas: Escolhas;
  onMudar: (parte: Partial<Escolhas>) => void;
  /** O campo "Endereço da imagem", mostrado só com "Imagem da internet". */
  campoDaImagem: React.ReactNode;
}

/** Bloco 4 (S1 AC 9 a 11): modelo, cor e imagem. */
export function Aparencia({ escolhas, onMudar, campoDaImagem }: AparenciaProps) {
  const nome = React.useId();

  return (
    <>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className={legenda}>Modelo</legend>
        <div className="grid grid-cols-3 gap-2">
          {MODELOS.map((modelo) => {
            const marcado = escolhas.modelo === modelo.valor;
            return (
              <label
                key={modelo.valor}
                className={clsx(
                  'flex cursor-pointer flex-col items-center gap-2 rounded-[10px] px-2 py-2.5 text-sm font-medium',
                  foco,
                  marcado ? 'border-2 border-ui-brand-blue text-ui-brand-blue' : 'border border-ui-line-strong text-ui-ink',
                )}
              >
                <input
                  type="radio"
                  name={`${nome}-modelo`}
                  value={modelo.valor}
                  checked={marcado}
                  onChange={() => onMudar({ modelo: modelo.valor })}
                  className="sr-only"
                />
                <svg viewBox="0 0 72 40" width="72" height="40" aria-hidden="true">
                  {modelo.desenho}
                </svg>
                {modelo.nome}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className={legenda}>Cor</legend>
        <div className="flex flex-wrap gap-2">
          {CORES_DA_ASSINATURA.map((cor) => {
            const marcada = escolhas.cor === cor.hex;
            return (
              <label
                key={cor.hex}
                title={cor.nome}
                className={clsx(
                  'flex size-9 cursor-pointer items-center justify-center rounded-full',
                  foco,
                  marcada ? 'ring-2 ring-ui-brand-blue ring-offset-2' : 'ring-1 ring-ui-line-strong',
                )}
                style={{ backgroundColor: cor.hex }}
              >
                <input
                  type="radio"
                  name={`${nome}-cor`}
                  value={cor.hex}
                  checked={marcada}
                  onChange={() => onMudar({ cor: cor.hex })}
                  className="sr-only"
                />
                <span className="sr-only">{cor.nome}</span>
                {marcada && <Check size={18} aria-hidden="true" className="text-white" />}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className={legenda}>Imagem</legend>
        <div className="flex flex-col gap-2 text-[15px] text-ui-ink">
          {IMAGENS.map((imagem) => (
            <label key={imagem.valor} className="flex min-h-7 cursor-pointer items-center gap-2.5">
              <input
                type="radio"
                name={`${nome}-imagem`}
                value={imagem.valor}
                checked={escolhas.imagem === imagem.valor}
                onChange={() => onMudar({ imagem: imagem.valor })}
                className="size-[18px] accent-ui-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand-blue"
              />
              {imagem.nome}
            </label>
          ))}
        </div>
      </fieldset>

      {escolhas.imagem === 'internet' && campoDaImagem}
    </>
  );
}
