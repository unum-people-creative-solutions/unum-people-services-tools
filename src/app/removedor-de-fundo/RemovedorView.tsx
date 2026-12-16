'use client';

import React from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Header } from '../../components/Header';
import { Footer } from '../../components/Footer';
import { Bloco } from '../../components/ui/Bloco';
import { Convite } from '../../components/ui/Convite';
import { Recolhivel } from '../../components/ui/Recolhivel';
import { Botao } from '../../components/ui/Botao';
import { type ControleDoTurnstile, Turnstile } from '../../components/Turnstile';
import { UpLoader } from '../../components/UpLoader';
import { AvisoDoLimite } from './AvisoDoLimite';
import { useMedicao } from '../../hooks/useMedicao';
import { usePreferenciasDoRemovedor } from '../../hooks/usePreferenciasDoRemovedor';
import { useSessao } from '../../hooks/useSessao';
import { chamarApi } from '../../lib/api';
import { gravarSessao } from '../../lib/sessao';
import { baixarArquivo } from '../../utils/qr/arquivo';
import { contasDoSeletor, type ContaDoSeletor } from '../../utils/removedorFundo/contas';
import { consultarCota, textoDoContador, type Cota } from '../../utils/removedorFundo/cota';
import { formatoDoResultado, nomeDoResultado } from '../../utils/removedorFundo/arquivo';
import { pintarRecorte, prepararRecorte, type Recorte } from '../../utils/removedorFundo/composicao';
import {
  abrirFoto,
  abrirMascara,
  ERRO_DA_IMAGEM,
  paraBlob,
  TIPOS_ACEITOS,
  type FotoAberta,
} from '../../utils/removedorFundo/imagem';
import { criarRecorte, enviarFoto, esperarRecorte, FalhaDoRecorte } from '../../utils/removedorFundo/recorte';
import { MENSAGEM_DO_SEM_OBJETO, recusaDoPost, type Recusa } from '../../utils/removedorFundo/recusa';
import { reduzirFoto } from '../../utils/removedorFundo/reducao';
import {
  FUNDOS,
  TIPOS_DA_IMAGEM,
  type EscolhaDoFundo,
  type TipoDaImagem,
} from '../../utils/removedorFundo/tipos';

const TEXTO_DA_ESPERA = 'Tirando o fundo… pode levar até 30 segundos.';
const MENSAGEM_DE_FALHA = 'Não foi possível tirar o fundo agora. Tente de novo. Esse recorte não foi contado.';
const MENSAGEM_DO_ROBO = 'Não foi possível confirmar que você não é um robô. Tente de novo.';
const MENSAGEM_DO_DOWNLOAD = 'Não foi possível gerar o arquivo. Tente baixar de novo.';
const COR_INICIAL = '#0B5FFF';
/** Qualidade do JPEG baixado: alta, o arquivo é o que a pessoa vai publicar. */
const QUALIDADE_DO_JPEG = 0.92;

/** A foto escolhida: o arquivo (o nome do resultado vem dele) e a imagem aberta. */
interface Escolhida {
  arquivo: File;
  foto: FotoAberta;
}

type Fase =
  | { nome: 'escolhendo' }
  | { nome: 'esperando' }
  | { nome: 'pronto'; recorte: Recorte; tipo: TipoDaImagem }
  | { nome: 'sem_objeto' }
  | { nome: 'recusado'; recusa: Recusa }
  | { nome: 'falhou' };

/** O xadrez que mostra onde o resultado é transparente. */
const XADREZ: React.CSSProperties = {
  backgroundColor: '#ffffff',
  backgroundImage: 'conic-gradient(#e2e5ea 25%, transparent 0 50%, #e2e5ea 0 75%, transparent 0)',
  backgroundSize: '20px 20px',
};

function OpcaoEmPilula({
  nome,
  grupo,
  marcada,
  desabilitada,
  onEscolher,
}: {
  nome: string;
  grupo: string;
  marcada: boolean;
  desabilitada?: boolean;
  onEscolher: () => void;
}) {
  return (
    <label
      className={clsx(
        'flex min-h-12 items-center justify-center whitespace-nowrap rounded-xl px-4 text-center text-[15px] font-semibold text-ui-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-ui-brand-blue',
        marcada ? 'border-2 border-ui-brand-blue bg-ui-brand-blue/[0.06]' : 'border border-ui-line bg-ui-bg',
        desabilitada ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:border-ui-line-strong',
      )}
    >
      <input
        type="radio"
        name={grupo}
        checked={marcada}
        disabled={desabilitada}
        onChange={onEscolher}
        className="sr-only"
      />
      {nome}
    </label>
  );
}

export default function RemovedorView({ children }: { children?: React.ReactNode }) {
  const { sessao, conhecida } = useSessao();
  // Na pintura da hidratação `sessao` é null sem que se saiba se a pessoa entrou: o que é de quem não entrou (a cota
  // pública, o `visitante_id`, o Turnstile, o "Sem cadastro") espera o navegador ler a sessão.
  const anonimo = conhecida && sessao === null;
  const { tipo, escolherTipo, visitanteId } = usePreferenciasDoRemovedor(anonimo);
  const { marcar, comecou } = useMedicao('removedor-fundo');

  const [escolhida, setEscolhida] = React.useState<Escolhida | null>(null);
  const [erroDaImagem, setErroDaImagem] = React.useState(false);
  const [fase, setFase] = React.useState<Fase>({ nome: 'escolhendo' });
  const [fundo, setFundo] = React.useState<EscolhaDoFundo>('transparente');
  const [cor, setCor] = React.useState(COR_INICIAL);
  const [token, setToken] = React.useState('');
  const [avisoDoRobo, setAvisoDoRobo] = React.useState(false);
  const [erroDoDownload, setErroDoDownload] = React.useState(false);
  const [cota, setCota] = React.useState<Cota | null>(null);
  const [contas, setContas] = React.useState<ContaDoSeletor[]>([]);

  const campo = React.useRef<HTMLInputElement>(null);
  const resultado = React.useRef<HTMLCanvasElement>(null);
  const turnstile = React.useRef<ControleDoTurnstile>(null);
  // A trava vale já no segundo toque, antes de a tela se refazer.
  const ocupado = React.useRef(false);
  const cancelamento = React.useRef<AbortController | null>(null);
  // A URL da prévia em uso, para soltá-la ao trocar de imagem e ao sair.
  const urlDaPrevia = React.useRef<string | null>(null);
  // Só a resposta do último pedido da cota vale: uma resposta atrasada de outra conta não a troca.
  const pedidoDaCota = React.useRef(0);

  React.useEffect(() => {
    marcar('visita');
  }, [marcar]);

  // `resultado` só conta depois de `comecou` (o hook cuida da ordem); a condição é reavaliada quando ele muda.
  const chegouAoResultado = fase.nome === 'pronto';
  React.useEffect(() => {
    if (chegouAoResultado && comecou) marcar('resultado');
  }, [chegouAoResultado, comecou, marcar]);

  const temSessao = sessao !== null;
  const tenantId = sessao?.tenantId;

  // A cota é da API: a página só mostra o que ela responde. Cota que falha: sem contador e sem aviso.
  const carregarCota = React.useCallback(async () => {
    // Sem saber da sessão, a cota que sairia seria a pública, e o `visitante_id` nasceria para quem talvez entrou.
    if (!conhecida) return;
    const numero = ++pedidoDaCota.current;
    const acesso = temSessao ? ({ sessao: true } as const) : ({ sessao: false, visitanteId: visitanteId() } as const);
    let nova: Cota | null = null;
    try {
      nova = await consultarCota(acesso);
    } catch {
      nova = null;
    }
    if (numero === pedidoDaCota.current) setCota(nova);
  }, [conhecida, temSessao, visitanteId]);

  // Ao abrir a página e quando a conta ativa muda.
  React.useEffect(() => {
    void carregarCota();
  }, [carregarCota, tenantId]);

  React.useEffect(() => {
    if (!temSessao) return;
    let vivo = true;
    chamarApi<unknown>('/me/tenants')
      .then((lista) => vivo && setContas(contasDoSeletor(lista)))
      .catch(() => vivo && setContas([]));
    return () => {
      vivo = false;
    };
  }, [temSessao]);

  React.useEffect(
    () => () => {
      cancelamento.current?.abort();
      if (urlDaPrevia.current) URL.revokeObjectURL(urlDaPrevia.current);
    },
    [],
  );

  const trocarEscolhida = (nova: Escolhida | null) => {
    if (urlDaPrevia.current) URL.revokeObjectURL(urlDaPrevia.current);
    urlDaPrevia.current = nova?.foto.url ?? null;
    setEscolhida(nova);
  };

  const escolherArquivo = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    try {
      const foto = await abrirFoto(arquivo);
      setErroDaImagem(false);
      trocarEscolhida({ arquivo, foto });
      marcar('comecou');
    } catch {
      trocarEscolhida(null);
      setErroDaImagem(true);
    }
  };

  const tirarOFundo = async () => {
    if (ocupado.current || !escolhida) return;
    // Sem o token do Turnstile, o pedido seria recusado: nem sai.
    if (!sessao && !token) {
      setAvisoDoRobo(true);
      return;
    }
    ocupado.current = true;
    setAvisoDoRobo(false);
    setFase({ nome: 'esperando' });
    const controle = new AbortController();
    cancelamento.current = controle;
    const tipoDoPedido = tipo;
    const acesso = sessao ? ({ sessao: true } as const) : ({ sessao: false, visitanteId: visitanteId() } as const);

    try {
      const reduzida = await reduzirFoto(escolhida.foto);
      if (controle.signal.aborted) return;
      let criado;
      try {
        criado = await criarRecorte(
          acesso,
          { tipo: tipoDoPedido, largura: reduzida.largura, altura: reduzida.altura, tamanho: reduzida.tamanho },
          token,
        );
      } catch (erro) {
        // A recusa do POST tem mensagem própria; um código fora da lista segue como falha comum.
        const recusa = erro instanceof FalhaDoRecorte && !controle.signal.aborted ? recusaDoPost(erro) : null;
        if (!recusa) throw erro;
        setFase({ nome: 'recusado', recusa });
        // O limite do dia mudou a cota: o contador não pode seguir dizendo que sobram recortes.
        if (recusa.tipo === 'limite') void carregarCota();
        return;
      } finally {
        // Um token do Turnstile vale para UM pedido: usado, é descartado, e o widget pede outro.
        if (!sessao) {
          setToken('');
          turnstile.current?.reiniciar();
        }
      }
      if (controle.signal.aborted) return;
      await enviarFoto(criado.envio_url, reduzida.jpeg);
      if (controle.signal.aborted) return;
      const fim = await esperarRecorte(acesso, criado.id, controle.signal);
      if (fim.status === 'sem_objeto') {
        setFase({ nome: 'sem_objeto' });
        void carregarCota();
        return;
      }
      const mascara = await abrirMascara(fim.mascara);
      if (controle.signal.aborted) return;
      setFundo('transparente');
      setFase({ nome: 'pronto', recorte: prepararRecorte(escolhida.foto, mascara), tipo: tipoDoPedido });
      void carregarCota();
    } catch (erro) {
      if (controle.signal.aborted || (erro instanceof FalhaDoRecorte && erro.motivo === 'cancelado')) return;
      setFase({ nome: 'falhou' });
      void carregarCota();
    } finally {
      ocupado.current = false;
    }
  };

  const formato = fase.nome === 'pronto' ? formatoDoResultado(fase.tipo, fundo, cor) : null;
  const corDoFundo = formato?.corDoFundo ?? null;
  const recorte = fase.nome === 'pronto' ? fase.recorte : null;

  // A prévia é o próprio arquivo: redesenhada na página a cada troca de fundo, sem chamar a API.
  React.useEffect(() => {
    if (recorte && resultado.current) pintarRecorte(resultado.current, recorte, corDoFundo);
  }, [recorte, corDoFundo]);

  const baixar = async () => {
    if (fase.nome !== 'pronto' || !formato || !escolhida || !resultado.current) return;
    setErroDoDownload(false);
    try {
      const blob = await paraBlob(
        resultado.current,
        formato.mime,
        formato.mime === 'image/jpeg' ? QUALIDADE_DO_JPEG : undefined,
      );
      baixarArquivo(blob, nomeDoResultado(escolhida.arquivo.name, formato.extensao));
      marcar('baixou');
    } catch {
      // O navegador não gerou o arquivo (o `toBlob` sem resultado, comum em celular simples com o canvas de até
      // 4096 px): a prévia continua na tela, a mensagem avisa e a pessoa pode tentar de novo.
      setErroDoDownload(true);
    }
  };

  const trocarConta = (id: string) => {
    // A cota se recarrega sozinha: a sessão muda, e o `tenantId` novo vai no `X-Tenant-ID`.
    if (sessao && id !== sessao.tenantId) gravarSessao({ ...sessao, tenantId: id });
  };

  const outraImagem = () => {
    setErroDoDownload(false);
    trocarEscolhida(null);
    setFase({ nome: 'escolhendo' });
  };

  const escolhendo = fase.nome === 'escolhendo';
  // O aviso do nível, sem repetir o que a recusa do limite já mostra.
  const limiteNaRecusa = fase.nome === 'recusado' && fase.recusa.tipo === 'limite';
  const nivelDoAviso = cota !== null && cota.restantes === 0 && !limiteNaRecusa ? cota.nivel : null;
  const outraImagemNaTela = (
    <Botao variante="contorno" onClick={outraImagem}>
      Outra imagem
    </Botao>
  );

  return (
    <div className="flex min-h-screen flex-col bg-ui-surface text-ui-ink">
      <Header ferramenta larguraDaFerramenta="larga" />

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-5 px-5 pb-10 pt-2">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-ui-ink">
            Tirar o fundo da imagem
          </h1>
          <p className="m-0 text-base leading-normal text-ui-muted">
            Tire o fundo da foto do produto, do logo ou da sua foto, grátis
          </p>
        </div>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 md:items-start md:gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            {temSessao && contas.length > 1 && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="conta-do-removedor" className="text-[15px] font-medium text-ui-ink">
                  Conta
                </label>
                <select
                  id="conta-do-removedor"
                  value={tenantId}
                  disabled={fase.nome === 'esperando'}
                  onChange={(e) => trocarConta(e.target.value)}
                  className="h-12 w-full min-w-0 rounded-lg border border-ui-line-strong bg-ui-bg px-3.5 text-base text-ui-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-brand-blue disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {contas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Bloco
              numero={1}
              titulo="Escolha a imagem"
              apoio="A foto vai reduzida para o nosso servidor só para o recorte e é apagada assim que ele termina."
            >
              <input
                ref={campo}
                type="file"
                accept={TIPOS_ACEITOS}
                className="hidden"
                tabIndex={-1}
                disabled={!escolhendo}
                onChange={(e) => {
                  const arquivo = e.target.files?.[0];
                  // Permite escolher o mesmo arquivo de novo depois de um erro.
                  const entrada = e.target;
                  void escolherArquivo(arquivo).finally(() => {
                    entrada.value = '';
                  });
                }}
              />
              {escolhida && (
                // eslint-disable-next-line @next/next/no-img-element -- URL blob: local, que o next/image não otimiza
                <img
                  src={escolhida.foto.url}
                  alt="A imagem escolhida"
                  className="mx-auto block max-h-64 w-auto max-w-full rounded-lg object-contain"
                />
              )}
              <Botao variante="contorno" disabled={!escolhendo} onClick={() => campo.current?.click()}>
                Escolher imagem
              </Botao>
              {erroDaImagem && (
                <p role="alert" className="m-0 text-[13px] font-medium leading-[1.45] text-ui-erro">
                  {ERRO_DA_IMAGEM}
                </p>
              )}
            </Bloco>

            <Bloco numero={2} titulo="O que tem na imagem">
              <div role="radiogroup" aria-label="O que tem na imagem" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TIPOS_DA_IMAGEM.map((t) => (
                  <OpcaoEmPilula
                    key={t.id}
                    nome={t.nome}
                    grupo="tipo-da-imagem"
                    marcada={(fase.nome === 'pronto' ? fase.tipo : tipo) === t.id}
                    desabilitada={!escolhendo}
                    onEscolher={() => escolherTipo(t.id)}
                  />
                ))}
              </div>
            </Bloco>

            {anonimo && (
              <Turnstile
                ref={turnstile}
                acao="tools-recorte"
                aoMudar={(novo) => {
                  setToken(novo);
                  if (novo) setAvisoDoRobo(false);
                }}
                aoFalhar={() => setToken('')}
              />
            )}

            <Botao disabled={!escolhendo || !escolhida} onClick={() => void tirarOFundo()}>
              Tirar o fundo
            </Botao>
            {avisoDoRobo && escolhendo && (
              <p role="alert" className="m-0 text-[13px] font-medium leading-[1.45] text-ui-erro">
                {MENSAGEM_DO_ROBO}
              </p>
            )}

            <div className="flex flex-col gap-1">
              {cota && <p className="m-0 text-[15px] leading-normal text-ui-ink">{textoDoContador(cota.restantes)}</p>}
              {anonimo && (
                <>
                  <p className="m-0 text-[13px] leading-[1.45] text-ui-muted">
                    Sem cadastro: 2 por dia. Com a conta grátis: 6 por dia.
                  </p>
                  <Link
                    href="/criar-conta"
                    className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-ui-brand-blue no-underline hover:text-ui-brand-purple"
                  >
                    Criar conta grátis
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            {fase.nome === 'esperando' && (
              <div role="status" className="flex flex-col items-center gap-3 rounded-xl border border-ui-line bg-ui-bg p-6">
                <UpLoader tamanho={56} />
                <p className="m-0 text-center text-[15px] text-ui-ink">{TEXTO_DA_ESPERA}</p>
              </div>
            )}

            {fase.nome === 'sem_objeto' && (
              <div className="flex flex-col items-start gap-3 rounded-xl border border-ui-line bg-ui-bg p-5">
                <p role="alert" className="m-0 text-[15px] leading-normal text-ui-ink">
                  {MENSAGEM_DO_SEM_OBJETO}
                </p>
                {outraImagemNaTela}
              </div>
            )}

            {fase.nome === 'recusado' && fase.recusa.tipo === 'mensagem' && (
              <div className="flex flex-col items-start gap-3 rounded-xl border border-ui-line bg-ui-bg p-5">
                <p role="alert" className="m-0 text-[15px] leading-normal text-ui-ink">
                  {fase.recusa.texto}
                </p>
                {outraImagemNaTela}
              </div>
            )}

            {fase.nome === 'recusado' && fase.recusa.tipo === 'limite' && (
              <div className="flex flex-col items-start gap-3 [&>*:first-child]:self-stretch">
                <AvisoDoLimite nivel={fase.recusa.nivel} />
                {outraImagemNaTela}
              </div>
            )}

            {fase.nome === 'falhou' && (
              <div className="flex flex-col items-start gap-3 rounded-xl border border-ui-line bg-ui-bg p-5">
                <p role="alert" className="m-0 text-[15px] leading-normal text-ui-ink">
                  {MENSAGEM_DE_FALHA}
                </p>
                <Botao variante="contorno" onClick={() => setFase({ nome: 'escolhendo' })}>
                  Tentar de novo
                </Botao>
              </div>
            )}

            {fase.nome === 'pronto' && (
              <section aria-label="Resultado" className="flex flex-col gap-4 rounded-xl border border-ui-line bg-ui-bg p-5">
                <div data-fundo="xadrez" className="flex justify-center overflow-hidden rounded-lg" style={XADREZ}>
                  <canvas
                    ref={resultado}
                    role="img"
                    aria-label="A imagem sem o fundo"
                    width={fase.recorte.largura}
                    height={fase.recorte.altura}
                    className="block h-auto max-h-[60vh] w-auto max-w-full"
                  />
                </div>

                {fase.tipo !== 'logo' && (
                  <div className="flex flex-col gap-2">
                    <span id="titulo-do-fundo" className="text-[15px] font-medium text-ui-ink">
                      Fundo
                    </span>
                    {/* Pílulas que quebram linha: "Transparente" não cabe num terço de 280 px. */}
                    <div role="radiogroup" aria-labelledby="titulo-do-fundo" className="flex flex-wrap gap-2 [&>label]:flex-1">
                      {FUNDOS.map((f) => (
                        <OpcaoEmPilula
                          key={f.id}
                          nome={f.nome}
                          grupo="fundo-do-resultado"
                          marcada={fundo === f.id}
                          onEscolher={() => setFundo(f.id)}
                        />
                      ))}
                    </div>
                    <label className="flex min-h-11 items-center gap-3 text-[15px] text-ui-ink">
                      <input
                        type="color"
                        aria-label="Cor do fundo"
                        value={cor}
                        onChange={(e) => {
                          setCor(e.target.value);
                          setFundo('cor');
                        }}
                        className="h-10 w-14 flex-none cursor-pointer rounded border border-ui-line-strong bg-ui-bg"
                      />
                      <span aria-hidden="true">Cor escolhida</span>
                    </label>
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <Botao onClick={() => void baixar()}>{fase.tipo === 'logo' ? 'Baixar PNG' : 'Baixar'}</Botao>
                  {outraImagemNaTela}
                </div>
                {erroDoDownload && (
                  <p role="alert" className="m-0 text-[13px] font-medium leading-[1.45] text-ui-erro">
                    {MENSAGEM_DO_DOWNLOAD}
                  </p>
                )}
              </section>
            )}

            {nivelDoAviso && <AvisoDoLimite nivel={nivelDoAviso} />}
          </div>
        </div>

        {children && (
          <Recolhivel titulo="Como tirar uma boa foto para recortar" variante="cartao" onAbrir={() => marcar('guia')}>
            <div>{children}</div>
          </Recolhivel>
        )}

        <Convite
          texto="Quer mostrar esse produto numa página do seu negócio?"
          link="Criar minha página"
          href="https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=removedor-fundo"
          onClick={() => marcar('convite')}
        />
      </main>

      <Footer />
    </div>
  );
}
