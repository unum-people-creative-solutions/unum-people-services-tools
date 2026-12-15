'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { useSessao } from '../hooks/useSessao';
import { iniciarLogin, sair } from '../lib/login';

interface HeaderProps {
  /** Páginas de ferramenta: mostra "Todas as ferramentas" abaixo do cabeçalho. */
  ferramenta?: boolean;
  /**
   * Largura do contêiner do link "Todas as ferramentas": `estreita` (padrão, as ferramentas de uma coluna)
   * ou `larga`, para a página que usa a largura inteira do site e precisa alinhar o link ao título.
   */
  larguraDaFerramenta?: 'estreita' | 'larga';
}

const botaoDoCabecalho =
  'inline-flex min-h-10 flex-none items-center rounded-full border border-white/40 px-4 text-sm font-medium text-white no-underline hover:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

/** A sessão no cabeçalho: o e-mail e "Sair"; sem sessão, "Entrar"; e o aviso quando um 401 a encerrou. */
function AcessoDaConta() {
  const { sessao, expirada } = useSessao();

  if (sessao) {
    return (
      <div className="ml-auto flex min-w-0 items-center gap-3">
        {/* Em tela estreita o e-mail tem teto: sem ele, um e-mail de 254 caracteres espreme a marca e a cobre. */}
        <span className="min-w-0 max-w-36 truncate text-sm text-ui-muted-on-canvas sm:max-w-none">{sessao.email}</span>
        <button type="button" className={botaoDoCabecalho} onClick={sair}>
          Sair
        </button>
      </div>
    );
  }
  return (
    <div className="ml-auto flex min-w-0 items-center gap-3">
      {expirada && <span className="text-sm text-ui-muted-on-canvas">Sua sessão terminou. Entre de novo.</span>}
      {/* Sem JavaScript o link leva a /entrar; com ele, o clique já começa o login a partir desta página. */}
      <Link
        href="/entrar"
        className={botaoDoCabecalho}
        onClick={(evento) => {
          evento.preventDefault();
          void iniciarLogin();
        }}
      >
        Entrar
      </Link>
    </div>
  );
}

export function Header({ ferramenta = false, larguraDaFerramenta = 'estreita' }: HeaderProps) {
  return (
    <>
      <header className="bg-ui-canvas">
        <div className="mx-auto flex w-full max-w-[1120px] items-center px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5 text-white no-underline">
            <Image
              src="/images/logo_simbolo.png"
              alt=""
              aria-hidden="true"
              width={461}
              height={541}
              priority
              className="h-7 w-auto"
            />
            <span className="text-[15px] font-semibold md:text-base">
              Unum People <span className="font-normal text-ui-muted-on-canvas">Tools</span>
            </span>
          </Link>
          <AcessoDaConta />
        </div>
      </header>
      {ferramenta && (
        <div
          className={`mx-auto w-full px-5 pt-5 ${larguraDaFerramenta === 'larga' ? 'max-w-[1120px]' : 'max-w-[640px]'}`}
        >
          <Link
            href="/"
            className="flex min-h-11 items-center gap-1 self-start text-sm font-medium text-ui-brand-blue no-underline hover:text-ui-brand-purple"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            Todas as ferramentas
          </Link>
        </div>
      )}
    </>
  );
}
