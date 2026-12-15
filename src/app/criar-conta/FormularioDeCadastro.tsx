'use client';

import { type FormEvent, useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { Botao } from '../../components/ui/Botao';
import { type ControleDoTurnstile, Turnstile } from '../../components/Turnstile';
import { UpLoader } from '../../components/UpLoader';
import { AVISOS, type Campo, ehCampo, MENSAGENS, mensagemDaRecusa, validarCadastro } from '../../lib/cadastro';
import { urlDaApi } from '../../lib/api';
import { iniciarLogin } from '../../lib/login';

/** A ordem dos campos na tela: o foco vai ao primeiro recusado. */
const ORDEM: Campo[] = ['nome', 'email', 'aceite_termo'];

type Erros = Partial<Record<Campo, string>>;

interface FormularioDeCadastroProps {
  /** O `term_url` do plano, ou `null` quando não há um `https://`. */
  urlDoTermo: string | null;
}

const entrada = (erro: boolean) =>
  clsx(
    'h-12 w-full rounded-lg bg-ui-bg px-3.5 text-base text-ui-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-brand-blue',
    erro ? 'border-2 border-ui-erro' : 'border border-ui-line-strong',
  );

/** O cadastro de `/criar-conta`: confere os campos na tela e chama `POST /public/tools-gratuito`. */
export function FormularioDeCadastro({ urlDoTermo }: FormularioDeCadastroProps) {
  const idBase = useId();
  const id = (nome: string) => `${idBase}-${nome}`;

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [aceito, setAceito] = useState(false);
  const [token, setToken] = useState('');
  // Quando o script da Cloudflare não carrega, o envio segue recusado, com a frase que diz por quê.
  const [semVerificacao, setSemVerificacao] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [aviso, setAviso] = useState<{ mensagem: string; jaTemConta: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [criado, setCriado] = useState<string | null>(null);
  const turnstile = useRef<ControleDoTurnstile>(null);
  // A trava vale já no segundo toque, antes de a tela se refazer.
  const enviandoRef = useRef(false);
  // Criada ao abrir a página: o reenvio depois de uma falha leva a mesma chave, e a API não cria duas vezes.
  const [chave] = useState(() => crypto.randomUUID());

  function limparErro(campo: Campo) {
    setErros((atuais) => {
      if (atuais[campo] === undefined) return atuais;
      const resto = { ...atuais };
      delete resto[campo];
      return resto;
    });
  }

  /** Mostra os avisos e leva o foco ao primeiro campo recusado. */
  function recusar(recusas: Erros) {
    setErros(recusas);
    const primeiro = ORDEM.find((campo) => recusas[campo] !== undefined);
    if (primeiro) document.getElementById(id(primeiro))?.focus();
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviandoRef.current) return;

    const recusas = validarCadastro({ nome, email, aceite: aceito, turnstile: token });
    if (recusas.turnstile_token !== undefined && semVerificacao) recusas.turnstile_token = MENSAGENS.robo;
    setAviso(null);
    if (Object.keys(recusas).length > 0) {
      recusar(recusas);
      return;
    }
    setErros({});

    enviandoRef.current = true;
    setEnviando(true);
    const emailLimpo = email.trim();
    let criou = false;
    try {
      const resposta = await fetch(urlDaApi('/public/tools-gratuito'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: nome.trim(),
          email: emailLimpo,
          aceite_termo: true,
          turnstile_token: token,
          chave,
        }),
      });
      if (resposta.status === 201) {
        criou = true;
        setCriado(emailLimpo);
        return;
      }
      const corpo: unknown = await resposta.json().catch(() => null);
      const campo = typeof corpo === 'object' && corpo !== null ? (corpo as { campo?: unknown }).campo : undefined;
      if (resposta.status === 400 && ehCampo(campo)) {
        recusar({ [campo]: AVISOS[campo] });
      } else {
        const jaTemConta = resposta.status === 409 && mensagemDaRecusa(409, corpo) === MENSAGENS.emailJaTemConta;
        setAviso({ mensagem: mensagemDaRecusa(resposta.status, corpo), jaTemConta });
      }
    } catch {
      setAviso({ mensagem: mensagemDaRecusa(null), jaTemConta: false });
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
      // Um token do Turnstile vale para UM envio: usá-lo de novo é recusado. Descarta o gasto e pede outro.
      if (!criou) {
        setToken('');
        turnstile.current?.reiniciar();
      }
    }
  }

  const controle = (campo: Campo) =>
    erros[campo] === undefined ? {} : { 'aria-invalid': true as const, 'aria-describedby': id(`${campo}-erro`) };
  const erroDe = (campo: Campo) =>
    erros[campo] === undefined ? null : (
      <p id={id(`${campo}-erro`)} className="m-0 text-[13px] font-medium leading-[1.45] text-ui-erro">
        {erros[campo]}
      </p>
    );

  if (criado !== null) {
    return (
      <div className="flex flex-col items-start gap-4">
        {/* O e-mail é uma palavra só, de até 254 caracteres: `wrap-anywhere` o quebra dentro dos 360 px. */}
        <p role="status" className="m-0 text-base leading-relaxed wrap-anywhere text-ui-ink">
          {`Sua conta foi criada. Enviamos a senha provisória para ${criado}.`}
        </p>
        <Botao onClick={iniciarLogin}>Entrar</Botao>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={enviar} noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id('nome')} className="text-[15px] font-medium text-ui-ink">
          Seu nome
        </label>
        <input
          id={id('nome')}
          className={entrada(erros.nome !== undefined)}
          type="text"
          autoComplete="name"
          value={nome}
          onChange={(evento) => {
            setNome(evento.target.value);
            limparErro('nome');
          }}
          {...controle('nome')}
        />
        {erroDe('nome')}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={id('email')} className="text-[15px] font-medium text-ui-ink">
          Seu e-mail
        </label>
        <input
          id={id('email')}
          className={entrada(erros.email !== undefined)}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(evento) => {
            setEmail(evento.target.value);
            limparErro('email');
          }}
          {...controle('email')}
        />
        {erroDe('email')}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-start gap-3">
          <input
            id={id('aceite_termo')}
            className="mt-1 size-5 flex-none accent-ui-brand-blue"
            type="checkbox"
            checked={aceito}
            onChange={(evento) => {
              setAceito(evento.target.checked);
              limparErro('aceite_termo');
            }}
            {...controle('aceite_termo')}
          />
          <label htmlFor={id('aceite_termo')} className="text-[15px] leading-relaxed text-ui-ink">
            Li e aceito os{' '}
            {urlDoTermo ? (
              <a
                href={urlDoTermo}
                target="_blank"
                rel="noopener noreferrer"
                className="text-ui-brand-blue underline hover:text-ui-brand-purple"
              >
                termos de uso
              </a>
            ) : (
              'termos de uso'
            )}
          </label>
        </div>
        {erroDe('aceite_termo')}
      </div>

      <div className="flex flex-col gap-1.5">
        <Turnstile
          ref={turnstile}
          aoMudar={(novo) => {
            setToken(novo);
            if (novo !== '') limparErro('turnstile_token');
          }}
          aoFalhar={() => {
            setSemVerificacao(true);
            setErros((atuais) => ({ ...atuais, turnstile_token: MENSAGENS.robo }));
          }}
          descritoPor={erros.turnstile_token === undefined ? undefined : id('turnstile_token-erro')}
        />
        {erroDe('turnstile_token')}
      </div>

      <div role="alert" className="text-[15px] font-medium leading-[1.45] text-ui-erro empty:hidden">
        {aviso?.mensagem}
      </div>
      {aviso?.jaTemConta && (
        <Botao variante="contorno" onClick={iniciarLogin} className="self-start">
          Entrar
        </Botao>
      )}

      <Botao type="submit" disabled={enviando} className="gap-2.5 self-stretch sm:self-start">
        {enviando && <UpLoader tamanho={18} />}
        Criar conta grátis
      </Botao>
    </form>
  );
}
