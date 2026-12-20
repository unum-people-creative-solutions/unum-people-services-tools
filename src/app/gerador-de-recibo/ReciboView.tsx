'use client';

import React from 'react';
import { Header } from '../../components/Header';
import { Footer } from '../../components/Footer';
import { Botao } from '../../components/ui/Botao';
import { BarraDoResultado } from '../../components/ui/BarraDoResultado';
import { BlocoDoCliente, type TextosDoCliente } from '../../components/documentos/BlocoDoCliente';
import { BlocoDoNegocio } from '../../components/documentos/BlocoDoNegocio';
import { Bloco } from '../../components/ui/Bloco';
import { Convite } from '../../components/ui/Convite';
import { Recolhivel } from '../../components/ui/Recolhivel';
import { BlocoDaAssinatura } from '../../components/recibo/BlocoDaAssinatura';
import { BlocoDoPagamento } from '../../components/recibo/BlocoDoPagamento';
import { AcoesDoPdf } from '../../components/documentos/AcoesDoPdf';
import { PreviaDoDocumento } from '../../components/documentos/PreviaDoDocumento';
import { useMedicao } from '../../hooks/useMedicao';
import { useNegocio } from '../../hooks/useNegocio';
import { usePdfPronto } from '../../hooks/usePdfPronto';
import { useRecibo } from '../../hooks/useRecibo';
import { lerTexto } from '../../utils/documentos/armazenamento';
import { hojeEmIso } from '../../utils/documentos/datas';
import { tituloComNumero } from '../../utils/documentos/documento';
import { formatarReais } from '../../utils/numeros';
import type { Cliente } from '../../utils/documentos/partes';
import type { Negocio } from '../../utils/documentos/negocio';
import type { Recibo } from '../../utils/recibo/armazenamento';
import { lerAtalhoDoOrcamento } from '../../utils/recibo/atalho';
import { CHAVE_DO_ORCAMENTO } from '../../utils/orcamento/armazenamento';
import type { Assinatura } from '../../utils/recibo/assinatura';
import { errosDoRecibo, novoRecibo, trocarNumero } from '../../utils/recibo/regras';
import { documentoDoRecibo, linkDoResumo, nomeDoArquivoDoRecibo, oQueFalta, resumoDoRecibo } from '../../utils/recibo/documento';

// O aparelho não muda sozinho durante a visita: não há o que assinar.
const semAssinatura = () => () => undefined;
const lerTextoDoOrcamento = () => lerTexto(CHAVE_DO_ORCAMENTO);

const ID_DA_AREA = 'seu-recibo';
const AJUDA_DO_NEGOCIO = 'Fica guardado neste aparelho para os próximos recibos.';
const TEXTOS_DE_QUEM_PAGOU: TextosDoCliente = {
  titulo: 'Quem pagou',
  nome: 'Nome de quem pagou',
  telefone: 'WhatsApp de quem pagou (opcional)',
  maisDados: 'Mais dados de quem pagou',
  documento: 'CPF ou CNPJ de quem pagou (opcional)',
  endereco: 'Endereço de quem pagou (opcional)',
};

export default function ReciboView({ children }: { children?: React.ReactNode }) {
  const negocio = useNegocio();
  const recibo = useRecibo();
  const dadosDoNegocio = negocio.estado;
  const dados = recibo.estado;

  const erros = React.useMemo(() => errosDoRecibo(dadosDoNegocio, dados), [dadosDoNegocio, dados]);

  // A assinatura desenhada só vive aqui, na memória da página (door 2). `quadro` troca o quadro por um vazio.
  const [assinatura, setAssinatura] = React.useState<Assinatura | null>(null);
  const [quadro, setQuadro] = React.useState(0);

  const { marcar, comecou } = useMedicao('recibo');
  React.useEffect(() => {
    marcar('visita');
  }, [marcar]);

  // O último orçamento (`tools-orcamento:v1`, só leitura): lido quando a página abre.
  const textoDoOrcamento = React.useSyncExternalStore(semAssinatura, lerTextoDoOrcamento, () => null);
  const atalho = React.useMemo(() => lerAtalhoDoOrcamento(textoDoOrcamento), [textoDoOrcamento]);
  const [usouOAtalho, setUsouOAtalho] = React.useState(false);

  // O PDF: só com o recibo pronto, desenhado 600 ms depois da última mudança (assinar e "Limpar" contam).
  const falta = React.useMemo(() => oQueFalta(dadosDoNegocio, dados), [dadosDoNegocio, dados]);
  const pronto = falta.length === 0;
  const documento = React.useMemo(
    () => (pronto ? documentoDoRecibo(dadosDoNegocio, dados, assinatura) : null),
    [pronto, dadosDoNegocio, dados, assinatura],
  );
  // O `resultado` conta quando o recibo passa a estar pronto depois do `comecou`: quem volta com o recibo
  // pronto guardado não conta.
  const estavaPronto = React.useRef(pronto);
  React.useEffect(() => {
    if (pronto && !estavaPronto.current && comecou) marcar('resultado');
    estavaPronto.current = pronto;
  }, [pronto, comecou, marcar]);
  const pdf = usePdfPronto(documento, nomeDoArquivoDoRecibo(dados.numero, dados.pagador.nome));
  const valorDaBarra = dados.valorCentavos > 0 ? formatarReais(dados.valorCentavos / 100) : 'Falta pouco';
  const resumo = pronto ? resumoDoRecibo(dadosDoNegocio, dados) : '';

  // O erro de um campo só aparece depois que a pessoa sai dele com o valor errado; a partir daí acompanha a digitação.
  const [visiveis, setVisiveis] = React.useState<ReadonlySet<string>>(() => new Set());
  const [editandoONegocio, setEditandoONegocio] = React.useState(false);
  const [confirmando, setConfirmando] = React.useState(false);
  const [apagou, setApagou] = React.useState(false);

  const erroDe = (chave: string) => (visiveis.has(chave) ? erros[chave] : undefined);
  const sairDe = (chaves: string[]) => {
    const comErro = chaves.filter((chave) => erros[chave] && !visiveis.has(chave));
    if (comErro.length > 0) setVisiveis(new Set([...visiveis, ...comErro]));
  };

  // Qualquer toque da pessoa tira o "Pronto, apagamos tudo.".
  const mudarNegocio = (parte: Partial<Negocio>) => {
    marcar('comecou');
    setApagou(false);
    negocio.mudar((atual) => ({ ...atual, ...parte }));
  };
  const mudarRecibo = (atualizar: (atual: Recibo) => Recibo) => {
    marcar('comecou');
    setApagou(false);
    recibo.mudar(atualizar);
  };
  const mudarPagador = (parte: Partial<Cliente>) => mudarRecibo((atual) => ({ ...atual, pagador: { ...atual.pagador, ...parte } }));

  const usarOAtalho = () => {
    if (!atalho) return;
    setUsouOAtalho(true);
    mudarRecibo((atual) => ({
      ...atual,
      pagador: atalho.pagador,
      valorCentavos: atalho.valorCentavos,
      referente: atalho.referente,
    }));
  };

  const novo = () => {
    setApagou(false);
    setVisiveis(new Set());
    recibo.mudar((atual) => novoRecibo(atual, hojeEmIso()));
    // As duas chaves ficam gravadas: o negócio segue o mesmo, o recibo já é o novo. A assinatura fica.
    negocio.gravarAgora();
  };
  const apagarTudo = () => {
    negocio.apagar();
    recibo.apagar();
    setAssinatura(null);
    setQuadro((n) => n + 1);
    setVisiveis(new Set());
    setEditandoONegocio(false);
    setConfirmando(false);
    setApagou(true);
  };

  const resumido = !editandoONegocio && negocio.guardado.nome.trim() !== '';

  return (
    <div className="flex min-h-screen flex-col bg-ui-surface text-ui-ink">
      <Header ferramenta larguraDaFerramenta="larga" />

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-5 px-5 pb-28 pt-2">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-ui-ink">Gerador de recibo</h1>
          <p className="m-0 text-base leading-normal text-ui-muted">
            Faça o recibo com o valor por extenso e mande em PDF pelo WhatsApp. Grátis, sem cadastro e sem anúncio.
          </p>
        </div>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            <BlocoDoNegocio
              numero={1}
              negocio={dadosDoNegocio}
              resumido={resumido}
              onEditar={() => setEditandoONegocio(true)}
              onMudar={mudarNegocio}
              erroDe={(campo) => erroDe(`negocio.${campo}`)}
              onSair={(campo) => sairDe([`negocio.${campo}`])}
              ajuda={AJUDA_DO_NEGOCIO}
            />

            <BlocoDoCliente
              numero={2}
              textos={TEXTOS_DE_QUEM_PAGOU}
              cliente={dados.pagador}
              onMudar={mudarPagador}
              erroDe={(campo) => erroDe(`pagador.${campo}`)}
              onSair={(campo) => sairDe([`pagador.${campo}`])}
              topo={
                atalho &&
                !usouOAtalho && (
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-ui-surface px-3.5 py-2.5">
                    <p className="m-0 text-[13px] leading-[1.4] text-ui-ink">
                      Usar o último orçamento: nº {atalho.numero}, {atalho.pagador.nome.trim()}, {formatarReais(atalho.valorCentavos / 100)}
                    </p>
                    <Botao variante="contorno" retangular className="!min-h-9 !px-4 !text-sm" onClick={usarOAtalho}>
                      Usar
                    </Botao>
                  </div>
                )
              }
            />

            <BlocoDoPagamento
              numero={3}
              recibo={dados}
              onMudar={(parte) => mudarRecibo((atual) => ({ ...atual, ...parte }))}
              onMudarNumero={(numero) => mudarRecibo((atual) => trocarNumero(atual, numero))}
              erroDe={erroDe}
              onSair={(campo) => sairDe([campo])}
            />

            <BlocoDaAssinatura
              key={quadro}
              numero={4}
              assinante={dados.assinante}
              onMudarAssinante={(assinante) => mudarRecibo((atual) => ({ ...atual, assinante }))}
              onAssinar={(nova) => {
                if (nova) marcar('comecou');
                setAssinatura(nova);
              }}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <Bloco id={ID_DA_AREA} titulo="Seu recibo">
              {!pronto && (
                <p className="m-0 text-sm leading-[1.45] text-ui-muted">Para gerar o PDF, falta: {falta.join(', ')}</p>
              )}
              {documento && <PreviaDoDocumento documento={documento} rotulo="Prévia do recibo" />}
              <AcoesDoPdf
                pdf={pdf}
                titulo={tituloComNumero({ titulo: 'Recibo', numero: dados.numero })}
                resumo={resumo}
                linkDoResumo={pronto ? linkDoResumo(dados.pagador.telefone, resumo) : ''}
                aoEnviar={() => marcar('baixou')}
              />
              <section aria-label="Dados deste aparelho" className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-x-[22px] gap-y-1.5">
                  <Botao variante="link" className="!font-semibold !text-ui-brand-blue !no-underline" onClick={novo}>
                    Novo recibo
                  </Botao>
                  {!confirmando && (
                    <Botao variante="link" className="!font-semibold !text-ui-brand-blue !no-underline" onClick={() => setConfirmando(true)}>
                      Apagar tudo deste aparelho
                    </Botao>
                  )}
                </div>
                {confirmando && (
                  <div className="flex max-w-[640px] flex-col gap-3 rounded-lg bg-ui-bg p-3.5">
                    <p className="m-0 text-[15px] font-medium text-ui-ink">
                      Apagar os dados do seu negócio e o recibo deste aparelho? O gerador de orçamento também usa os dados do negócio.
                    </p>
                    <div className="flex gap-3">
                      <Botao retangular onClick={apagarTudo}>Sim, apagar</Botao>
                      <Botao variante="contorno" retangular autoFocus onClick={() => setConfirmando(false)}>
                        Cancelar
                      </Botao>
                    </div>
                  </div>
                )}
                {apagou && (
                  <p role="status" className="m-0 text-sm font-medium text-ui-ok">
                    Pronto, apagamos tudo.
                  </p>
                )}
              </section>
            </Bloco>
          </div>
        </div>

        {children && (
          <Recolhivel titulo="Como fazer um recibo que vale" variante="cartao" seta onAbrir={() => marcar('guia')}>
            <div>{children}</div>
          </Recolhivel>
        )}

        <Convite
          texto="Quer que novos clientes te achem e te chamem no WhatsApp? Crie a página do seu negócio."
          link="Criar minha página"
          href="https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=recibo"
          onClick={() => marcar('convite')}
        />
      </main>

      <BarraDoResultado rotulo="Valor" valor={valorDaBarra} alvoId={ID_DA_AREA} />

      <Footer />
    </div>
  );
}
