'use client';

import React from 'react';
import clsx from 'clsx';

const ABAS = [
  {
    nome: 'Gmail',
    passos: [
      'No computador, abra o Gmail, clique na engrenagem e em "Ver todas as configurações".',
      'Na aba "Geral", desça até "Assinatura" e clique em "Criar nova". Dê um nome, como "Trabalho".',
      'Clique na caixa ao lado e cole a assinatura (Ctrl+V).',
      'Em "Padrões de assinatura", escolha a assinatura nova para "Novos e-mails" e "Respostas/encaminhamentos".',
      'Clique em "Salvar alterações", no fim da página.',
    ],
  },
  {
    nome: 'Outlook',
    passos: [
      'No Outlook na web ou no novo Outlook, abra Configurações e depois Contas e Assinaturas.',
      'Clique em Nova assinatura, dê um nome e cole a assinatura (Ctrl+V).',
      'Escolha a assinatura para novas mensagens e para respostas e clique em Salvar.',
      'No Outlook clássico do Windows, o caminho é Arquivo, Opções, Email, Assinaturas.',
    ],
  },
  {
    nome: 'Apple Mail',
    passos: [
      'No Mac, abra o Mail e vá em Mail, Ajustes, Assinaturas.',
      'Escolha a conta, clique em + e dê um nome.',
      'Desmarque a opção de usar sempre a fonte padrão das mensagens.',
      'Cole a assinatura (Cmd+V) e feche a janela.',
    ],
  },
  {
    nome: 'Celular',
    passos: [
      'iPhone e iPad: copie a assinatura nesta página pelo próprio aparelho. Abra Ajustes, Apps, Mail, Assinatura e cole.',
      'Se a formatação sumir no iPhone, agite o aparelho e toque em Desfazer.',
      'Android: o app do Gmail aceita só texto na assinatura do celular. Configure a assinatura no Gmail do computador: ela vale para os e-mails que você manda pelo computador.',
    ],
  },
] as const;

/**
 * "Onde colar" (S2 AC 5 e 6): os passos de cada aplicativo de e-mail, em abas. As abas seguem o padrão
 * de abas do WAI-ARIA: só a aberta entra na ordem do Tab, e as setas trocam de aba (a última volta à
 * primeira).
 */
export function OndeColar() {
  const base = React.useId();
  const [aberta, setAberta] = React.useState(0);
  const abas = React.useRef<(HTMLButtonElement | null)[]>([]);

  const ir = (indice: number) => {
    const destino = (indice + ABAS.length) % ABAS.length;
    setAberta(destino);
    abas.current[destino]?.focus();
  };

  const aoTeclar = (e: React.KeyboardEvent, indice: number) => {
    const destino = { ArrowRight: indice + 1, ArrowLeft: indice - 1, Home: 0, End: ABAS.length - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    ir(destino);
  };

  const idDaAba = (i: number) => `${base}-aba-${i}`;
  const idDoPainel = (i: number) => `${base}-painel-${i}`;

  return (
    <section aria-labelledby={`${base}-titulo`} className="flex flex-col gap-3.5 rounded-xl border border-ui-line bg-ui-bg p-5">
      <h2 id={`${base}-titulo`} className="m-0 text-base font-semibold text-ui-ink">
        Onde colar
      </h2>
      <div className="flex flex-col gap-3.5">
        <div
          role="tablist"
          aria-label="Onde colar a assinatura"
          className="flex flex-wrap gap-1 border-b border-ui-line"
        >
          {ABAS.map(({ nome }, i) => (
            <button
              key={nome}
              ref={(el) => {
                abas.current[i] = el;
              }}
              id={idDaAba(i)}
              type="button"
              role="tab"
              aria-selected={i === aberta}
              aria-controls={idDoPainel(i)}
              tabIndex={i === aberta ? 0 : -1}
              onClick={() => setAberta(i)}
              onKeyDown={(e) => aoTeclar(e, i)}
              className={clsx(
                '-mb-px min-h-11 border-b-2 px-3 py-2 font-[inherit] text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand-blue',
                i === aberta
                  ? 'border-ui-brand-blue text-ui-brand-blue'
                  : 'border-transparent text-ui-muted hover:text-ui-ink',
              )}
            >
              {nome}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={idDoPainel(aberta)} aria-labelledby={idDaAba(aberta)}>
          <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5 text-[14.5px] leading-normal text-ui-ink">
            {ABAS[aberta].passos.map((passo) => (
              <li key={passo}>{passo}</li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
