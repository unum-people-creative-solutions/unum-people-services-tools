'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Botao } from '../../../components/ui/Botao';
import { UpLoader } from '../../../components/UpLoader';
import { carregarContaAtiva } from '../../../lib/contaAtiva';
import { concluirLogin, iniciarLogin } from '../../../lib/login';

/** O retorno do Cognito: troca o código, guarda a sessão, escolhe a conta e volta à página de origem. */
export function RetornoDoLogin() {
  const router = useRouter();
  const [falhou, setFalhou] = useState(false);
  // O retorno vale uma vez: em StrictMode o efeito roda duas vezes, e a segunda não acharia mais o verificador.
  const iniciou = useRef(false);

  useEffect(() => {
    if (iniciou.current) return;
    iniciou.current = true;
    const consulta = new URLSearchParams(window.location.search);
    concluirLogin({ code: consulta.get('code'), state: consulta.get('state') }).then(
      async ({ origem }) => {
        // A sessão já vale: se a conta não carregar, a pessoa segue logada e a escolha fica para a próxima chamada.
        await carregarContaAtiva().catch(() => undefined);
        router.replace(origem);
      },
      () => setFalhou(true),
    );
  }, [router]);

  if (falhou) {
    return (
      <>
        <p role="alert" className="m-0 text-base font-medium text-ui-erro">
          Não foi possível entrar. Tente de novo.
        </p>
        <Botao onClick={() => void iniciarLogin()}>Entrar</Botao>
      </>
    );
  }
  return (
    <>
      <UpLoader tamanho={56} />
      <p role="status" className="m-0 text-base text-ui-muted">
        Entrando…
      </p>
    </>
  );
}
