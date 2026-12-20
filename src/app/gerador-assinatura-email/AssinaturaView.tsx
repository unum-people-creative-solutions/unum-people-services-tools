'use client';

import React from 'react';
import { Header } from '../../components/Header';
import { Footer } from '../../components/Footer';
import { Bloco } from '../../components/ui/Bloco';
import { Botao } from '../../components/ui/Botao';
import { Convite } from '../../components/ui/Convite';
import { Recolhivel } from '../../components/ui/Recolhivel';
import { CampoDaAssinatura } from '../../components/assinatura/CampoDaAssinatura';
import { Aparencia } from '../../components/assinatura/Aparencia';
import { OndeColar } from '../../components/assinatura/OndeColar';
import { PreviaDaAssinatura } from '../../components/assinatura/PreviaDaAssinatura';
import { useAssinatura } from '../../hooks/useAssinatura';
import { useMedicao } from '../../hooks/useMedicao';
import { LIMITES, MENSAGENS, validarCampos, type NomeDoCampo } from '../../utils/assinatura/campos';
import { copiarAssinatura, copiarCodigoHtml } from '../../utils/assinatura/copiar';
import { montarAssinatura, type Aparencia as Escolhas } from '../../utils/assinatura/html';
import { textoDaAssinatura } from '../../utils/assinatura/texto';

const OUTRAS_REDES = ['facebook', 'linkedin', 'tiktok', 'youtube'] as const;

interface DefinicaoDoCampo {
  campo: NomeDoCampo;
  rotulo: string;
  placeholder: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
}

const QUEM_E_VOCE: DefinicaoDoCampo[] = [
  { campo: 'nome', rotulo: 'Nome', placeholder: 'Ana Souza', autoComplete: 'name' },
  { campo: 'cargo', rotulo: 'Cargo ou profissão (opcional)', placeholder: 'Confeiteira', autoComplete: 'organization-title' },
  { campo: 'empresa', rotulo: 'Empresa ou negócio (opcional)', placeholder: 'Doces da Ana', autoComplete: 'organization' },
  { campo: 'frase', rotulo: 'Frase (opcional)', placeholder: 'Atendo de segunda a sábado, das 8h às 18h.' },
];

const COMO_FALAR: DefinicaoDoCampo[] = [
  { campo: 'whatsapp', rotulo: 'WhatsApp (opcional)', placeholder: '(11) 98765-4321', inputMode: 'tel', autoComplete: 'tel-national' },
  { campo: 'telefone', rotulo: 'Telefone fixo (opcional)', placeholder: '(11) 3456-7890', inputMode: 'tel' },
  { campo: 'email', rotulo: 'E-mail (opcional)', placeholder: 'contato@seunegocio.com.br', inputMode: 'email', autoComplete: 'email' },
  { campo: 'site', rotulo: 'Site ou página (opcional)', placeholder: 'seunegocio.com.br', inputMode: 'url', autoComplete: 'url' },
  { campo: 'endereco', rotulo: 'Endereço (opcional)', placeholder: 'Rua, número - bairro, cidade - UF', autoComplete: 'street-address' },
];

const INSTAGRAM: DefinicaoDoCampo = { campo: 'instagram', rotulo: 'Instagram', placeholder: '@seunegocio' };

const OUTRAS: DefinicaoDoCampo[] = [
  { campo: 'facebook', rotulo: 'Facebook', placeholder: 'facebook.com/seunegocio', inputMode: 'url' },
  { campo: 'linkedin', rotulo: 'LinkedIn', placeholder: 'linkedin.com/in/seunome', inputMode: 'url' },
  { campo: 'tiktok', rotulo: 'TikTok', placeholder: '@seunegocio' },
  { campo: 'youtube', rotulo: 'YouTube', placeholder: 'youtube.com/@seunegocio', inputMode: 'url' },
];

const IMAGEM_DA_INTERNET: DefinicaoDoCampo = {
  campo: 'imagemUrl',
  rotulo: 'Endereço da imagem',
  placeholder: 'https://seunegocio.com.br/logo.png',
  inputMode: 'url',
};

const COPIADA = 'Assinatura copiada. Agora cole no seu e-mail.';
const CODIGO_COPIADO = 'Código HTML copiado.';
const NAO_COPIOU = 'Não conseguimos copiar. Selecione a assinatura na prévia e copie com Ctrl+C. No celular, toque e segure.';
const NAO_COPIOU_O_CODIGO = 'Não conseguimos copiar o código HTML. Tente de novo.';

const AJUDA_DA_IMAGEM =
  'Cole o endereço de uma imagem que já está na internet, como o logo do seu site. Ele começa com https://.';

/**
 * Conta as mudanças do formulário. A cópia anota quantas havia ao começar: se o número mudou quando ela
 * termina, o aviso de cópia já não vale (S2 AC 4).
 */
function useMudancas() {
  const contagem = React.useRef(0);
  return React.useMemo(
    () => ({
      anotar: () => {
        contagem.current += 1;
      },
      atual: () => contagem.current,
    }),
    [],
  );
}

export default function AssinaturaView({ children }: { children?: React.ReactNode }) {
  const { campos, aparencia, guardado, mudarCampo, mudarAparencia, apagar } = useAssinatura();
  const { dados, erros } = React.useMemo(() => validarCampos(campos), [campos]);
  // O erro de um campo só aparece depois que a pessoa sai dele com o valor errado (S1 AC 8); a partir
  // daí acompanha a digitação.
  const [errosVisiveis, setErrosVisiveis] = React.useState<ReadonlySet<NomeDoCampo>>(() => new Set());
  // O endereço da imagem que não carregou na prévia: ele fica fora da assinatura (S1 AC 12).
  const [imagemQueFalhou, setImagemQueFalhou] = React.useState<string | null>(null);
  const [aviso, setAviso] = React.useState<{ texto: string; erro?: boolean } | null>(null);
  const [confirmando, setConfirmando] = React.useState(false);
  const [apagou, setApagou] = React.useState(false);
  // Cada "Sim, apagar" monta "Outras redes" de novo, fechado como na primeira visita (S3 AC 5).
  const [apagamentos, setApagamentos] = React.useState(0);
  const { marcar, comecou } = useMedicao('assinatura-email');
  const mudancas = useMudancas();

  const imagemFalhou = dados.imagemUrl !== undefined && dados.imagemUrl === imagemQueFalhou;
  const html = React.useMemo(
    () => montarAssinatura(imagemFalhou ? { ...dados, imagemUrl: undefined } : dados, aparencia),
    [dados, aparencia, imagemFalhou],
  );

  React.useEffect(() => {
    marcar('visita');
  }, [marcar]);

  // O `resultado` conta quando a assinatura passa a existir depois do `comecou`: quem volta com a
  // assinatura guardada não conta (o hook exige `comecou` antes), e quem apaga o nome e o digita de novo
  // faz a assinatura existir outra vez.
  const temAssinatura = html !== '';
  const tinhaAssinatura = React.useRef(temAssinatura);
  React.useEffect(() => {
    if (temAssinatura && !tinhaAssinatura.current && comecou) marcar('resultado');
    tinhaAssinatura.current = temAssinatura;
  }, [temAssinatura, comecou, marcar]);

  // "Outras redes" abre sozinho quando o aparelho devolve uma delas preenchida (S1 AC 4). `guardado` é o
  // que veio ao chegar, então digitar durante a visita não o abre nem o fecha: só o clique da pessoa.
  const outrasGuardadas = guardado !== null && OUTRAS_REDES.some((rede) => guardado.campos[rede].trim() !== '');

  // Campo ou escolha: qualquer toque da pessoa começa (restaurar do aparelho não passa por aqui).
  const digitar = (campo: NomeDoCampo, valor: string) => {
    marcar('comecou');
    mudancas.anotar();
    setAviso(null);
    setApagou(false);
    mudarCampo(campo, valor);
  };
  const escolher = (parte: Partial<Escolhas>) => {
    marcar('comecou');
    mudancas.anotar();
    setAviso(null);
    setApagou(false);
    mudarAparencia(parte);
  };
  const apagarTudo = () => {
    mudancas.anotar();
    apagar();
    setErrosVisiveis(new Set());
    setImagemQueFalhou(null);
    setAviso(null);
    setConfirmando(false);
    setApagou(true);
    setApagamentos((n) => n + 1);
  };
  const sair = (campo: NomeDoCampo) => {
    if (erros[campo] && !errosVisiveis.has(campo)) setErrosVisiveis(new Set(errosVisiveis).add(campo));
  };

  // Depois de copiar: o aviso (se nada mudou no formulário enquanto a cópia andava) e a medição.
  const depoisDeCopiar = (copiou: boolean, antes: number, sucesso: string, falha: string) => {
    if (copiou) marcar('baixou');
    if (antes !== mudancas.atual()) return;
    setAviso(copiou ? { texto: sucesso } : { texto: falha, erro: true });
  };

  const copiarAssinaturaPronta = async (alvo: HTMLElement | null) => {
    const antes = mudancas.atual();
    const copiou = await copiarAssinatura({ html, texto: textoDaAssinatura(dados), alvo });
    depoisDeCopiar(copiou, antes, COPIADA, NAO_COPIOU);
  };

  const copiarHtml = async () => {
    const antes = mudancas.atual();
    depoisDeCopiar(await copiarCodigoHtml(html), antes, CODIGO_COPIADO, NAO_COPIOU_O_CODIGO);
  };

  const erroDe = (campo: NomeDoCampo) => (errosVisiveis.has(campo) ? erros[campo] : undefined);

  const campo = ({ campo: nome, rotulo, placeholder, inputMode, autoComplete }: DefinicaoDoCampo, extra: { ajuda?: string; erro?: string } = {}) => (
    <CampoDaAssinatura
      key={nome}
      rotulo={rotulo}
      valor={campos[nome]}
      onChange={(valor) => digitar(nome, valor)}
      onBlur={() => sair(nome)}
      maxLength={LIMITES[nome]}
      placeholder={placeholder}
      inputMode={inputMode}
      autoComplete={autoComplete}
      ajuda={extra.ajuda}
      erro={'erro' in extra ? extra.erro : erroDe(nome)}
    />
  );

  return (
    <div className="flex min-h-screen flex-col bg-ui-surface text-ui-ink">
      <Header ferramenta larguraDaFerramenta="larga" />

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-5 px-5 pb-10 pt-2">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-ui-ink">
            Gerador de assinatura de e-mail
          </h1>
          <p className="m-0 text-base leading-normal text-ui-muted">
            Monte a sua, copie e cole no Gmail, no Outlook ou no Apple Mail. Grátis, sem cadastro e sem anúncio.
          </p>
        </div>

        {/* Uma coluna no celular, com a prévia depois do formulário; de `md` em diante, duas (S1 AC 16). */}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 md:items-start md:gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            <Bloco numero={1} titulo="Quem é você">
              {QUEM_E_VOCE.map((definicao) => campo(definicao))}
            </Bloco>

            <Bloco numero={2} titulo="Como falar com você">
              {COMO_FALAR.map((definicao) => campo(definicao))}
            </Bloco>

            <Bloco numero={3} titulo="Redes sociais (opcional)">
              {campo(INSTAGRAM)}
              {/* Com o marcador do <details>, como no protótipo: o `Recolhivel` não mostra o triângulo. */}
              <details key={apagamentos} open={outrasGuardadas} className="border-t border-ui-line pt-3">
                <summary className="cursor-pointer py-1 text-[15px] font-semibold text-ui-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand-blue">
                  Outras redes
                </summary>
                <div className="flex flex-col gap-[18px] pt-3">{OUTRAS.map((definicao) => campo(definicao))}</div>
              </details>
            </Bloco>

            <Bloco numero={4} titulo="Aparência">
              <Aparencia
                escolhas={aparencia}
                onMudar={escolher}
                campoDaImagem={campo(IMAGEM_DA_INTERNET, {
                  ajuda: AJUDA_DA_IMAGEM,
                  erro: erroDe('imagemUrl') ?? (imagemFalhou ? MENSAGENS.imagem : undefined),
                })}
              />
            </Bloco>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <PreviaDaAssinatura
              html={html}
              onCopiarAssinatura={copiarAssinaturaPronta}
              onCopiarHtml={copiarHtml}
              aviso={aviso}
              onImagemFalhou={(endereco) => {
                // Só a imagem da pessoa conta: um ícone que não carregou não é o endereço dela.
                if (endereco === dados.imagemUrl) setImagemQueFalhou(endereco);
              }}
            />
            {html !== '' && <OndeColar />}
          </div>
        </div>

        <section aria-label="Apagar dados" className="flex flex-col gap-3">
          {confirmando ? (
            <div className="flex max-w-[640px] flex-col gap-3 rounded-lg bg-ui-bg p-3.5">
              <p className="m-0 text-[15px] font-medium text-ui-ink">Apagar tudo o que você digitou neste aparelho?</p>
              <div className="flex gap-3">
                <Botao onClick={apagarTudo}>Sim, apagar</Botao>
                <Botao variante="contorno" autoFocus onClick={() => setConfirmando(false)}>
                  Cancelar
                </Botao>
              </div>
            </div>
          ) : (
            <Botao variante="link" onClick={() => setConfirmando(true)}>
              Apagar o que eu digitei
            </Botao>
          )}
          {apagou && (
            <p role="status" className="m-0 text-sm font-medium text-ui-ok">
              Pronto, apagamos tudo.
            </p>
          )}
        </section>

        {children && (
          <Recolhivel titulo="Como usar a sua assinatura" variante="cartao" onAbrir={() => marcar('guia')}>
            <div>{children}</div>
          </Recolhivel>
        )}

        <Convite
          texto="Quer pôr na assinatura o link de uma página do seu negócio? Crie a sua."
          link="Criar minha página"
          href="https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=assinatura-email"
          onClick={() => marcar('convite')}
        />
      </main>

      <Footer />
    </div>
  );
}
