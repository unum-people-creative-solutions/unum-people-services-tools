import Link from 'next/link';
import { guardarOrigem } from '../../lib/login';
import { AVISO_DO_LIMITE, LINK_DOS_PLANOS, type NivelDaCota } from '../../utils/removedorFundo/cota';

const BOTAO = 'inline-flex min-h-12 items-center justify-center rounded-full px-[22px] text-base font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand-blue';
const PRINCIPAL = `${BOTAO} bg-ui-brand-blue text-white hover:bg-ui-brand-purple`;
const CONTORNO = `${BOTAO} border-[1.5px] border-ui-brand-blue bg-ui-bg text-ui-brand-blue hover:border-ui-brand-purple hover:text-ui-brand-purple`;

/**
 * O aviso de quando o limite do dia acabou: o texto do nível e o próximo passo dele. Sem cadastro, criar a conta ou
 * entrar; com cadastro, conhecer os planos; quem já paga só lê que volta amanhã.
 */
export function AvisoDoLimite({ nivel }: { nivel: NivelDaCota }) {
  return (
    <div role="status" className="flex flex-col items-start gap-3 rounded-xl border border-ui-line bg-ui-bg p-5">
      <p className="m-0 text-[15px] leading-normal text-ui-ink">{AVISO_DO_LIMITE[nivel]}</p>
      {nivel === 'sem_cadastro' && (
        <div className="flex flex-wrap gap-3">
          <Link href="/criar-conta" className={PRINCIPAL}>
            Criar conta grátis
          </Link>
          {/* O clique guarda esta página como origem do login, como o "Entrar" do cabeçalho. */}
          <Link href="/entrar" className={CONTORNO} onClick={guardarOrigem}>
            Entrar
          </Link>
        </div>
      )}
      {nivel === 'com_cadastro' && (
        <a href={LINK_DOS_PLANOS} className={PRINCIPAL}>
          Conhecer os planos
        </a>
      )}
    </div>
  );
}
