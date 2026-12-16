'use client';

import { type Ref, useEffect, useImperativeHandle, useRef } from 'react';

type OpcoesDoWidget = {
  sitekey: string;
  action: string;
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
};

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, opcoes: OpcoesDoWidget) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

const SCRIPT_ID = 'turnstile-api';
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/**
 * A API confere a `action` do token. Sem a propriedade `acao`, vale a do cadastro, cuja Lambda é a da contratação
 * (`lp-checkout`).
 */
const ACAO_PADRAO = 'lp-checkout';

/**
 * Chama `pronto` já, se a Cloudflare carregou, ou quando o script dela carregar; chama `falhou` se o script
 * não carregar (bloqueado pelo navegador ou sem rede). Devolve o cancelamento.
 */
function quandoCarregar(pronto: () => void, falhou: () => void): () => void {
  if (window.turnstile) {
    pronto();
    return () => {};
  }
  const script = (document.getElementById(SCRIPT_ID) as HTMLScriptElement | null) ?? criarScript();
  const aoCarregar = () => pronto();
  const aoFalhar = () => {
    // Tira o script do documento: a próxima tela que montar o widget pede o script de novo.
    script.remove();
    falhou();
  };
  script.addEventListener('load', aoCarregar);
  script.addEventListener('error', aoFalhar);
  return () => {
    script.removeEventListener('load', aoCarregar);
    script.removeEventListener('error', aoFalhar);
  };
}

function criarScript(): HTMLScriptElement {
  const script = document.createElement('script');
  script.id = SCRIPT_ID;
  script.src = SCRIPT_URL;
  script.async = true;
  document.head.appendChild(script);
  return script;
}

export type ControleDoTurnstile = { reiniciar: () => void };

type Props = {
  /** O token quando a pessoa passa na verificação; vazio quando ele vence ou o widget falha. */
  aoMudar: (token: string) => void;
  /** Chamado quando o script da Cloudflare não carrega, e o widget não aparece. */
  aoFalhar: () => void;
  /** O id do aviso que fica junto do widget, quando há um. */
  descritoPor?: string;
  /** A `action` que a API espera no token. Padrão: `lp-checkout`. Lida só ao desenhar o widget. */
  acao?: string;
  ref?: Ref<ControleDoTurnstile>;
};

/** O widget do Turnstile (Cloudflare), desenhado com a chave pública de `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. */
export function Turnstile({ aoMudar, aoFalhar, descritoPor, acao = ACAO_PADRAO, ref }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const acaoDoWidget = useRef(acao);
  const widget = useRef<string | undefined>(undefined);
  const quemOuve = useRef(aoMudar);
  const quemAvisa = useRef(aoFalhar);
  useEffect(() => {
    quemOuve.current = aoMudar;
    quemAvisa.current = aoFalhar;
  }, [aoMudar, aoFalhar]);

  useImperativeHandle(ref, () => ({ reiniciar: () => window.turnstile?.reset(widget.current) }), []);

  useEffect(() => {
    const chave = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!chave) {
      console.error('Turnstile: NEXT_PUBLIC_TURNSTILE_SITE_KEY não está definida.');
      return;
    }
    const cancelar = quandoCarregar(
      () => {
        if (!container.current || !window.turnstile || widget.current !== undefined) return;
        widget.current = window.turnstile.render(container.current, {
          sitekey: chave,
          action: acaoDoWidget.current,
          callback: (token) => quemOuve.current(token),
          'expired-callback': () => quemOuve.current(''),
          'error-callback': () => quemOuve.current(''),
        });
      },
      () => quemAvisa.current(),
    );
    return () => {
      cancelar();
      if (widget.current !== undefined) window.turnstile?.remove(widget.current);
      widget.current = undefined;
    };
  }, []);

  return <div ref={container} role="group" aria-label="Verificação de segurança" aria-describedby={descritoPor} />;
}
