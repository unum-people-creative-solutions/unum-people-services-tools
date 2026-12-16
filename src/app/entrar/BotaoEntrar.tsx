'use client';

import { Botao } from '../../components/ui/Botao';
import { iniciarLogin } from '../../lib/login';

/** O "Entrar" da página `/entrar`: leva ao login da Unum. */
export function BotaoEntrar() {
  return (
    <Botao onClick={() => void iniciarLogin()} className="self-stretch sm:self-start">
      Entrar
    </Botao>
  );
}
