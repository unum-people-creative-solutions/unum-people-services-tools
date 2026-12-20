'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '../../components/Header';
import { Footer } from '../../components/Footer';
import { Botao } from '../../components/ui/Botao';
import { BarraDoResultado } from '../../components/ui/BarraDoResultado';
import { Bloco } from '../../components/ui/Bloco';
import { Convite } from '../../components/ui/Convite';
import { Recolhivel } from '../../components/ui/Recolhivel';
import { BlocoDoCliente } from '../../components/documentos/BlocoDoCliente';
import { BlocoDoNegocio } from '../../components/documentos/BlocoDoNegocio';
import { ItensDoDocumento } from '../../components/documentos/ItensDoDocumento';
import { BlocoDasCondicoes } from '../../components/orcamento/BlocoDasCondicoes';
import { PreviaDoDocumento } from '../../components/documentos/PreviaDoDocumento';
import { AcoesDoPdf } from '../../components/documentos/AcoesDoPdf';
import { useMedicao } from '../../hooks/useMedicao';
import { useNegocio } from '../../hooks/useNegocio';
import { useOrcamento } from '../../hooks/useOrcamento';
import { usePdfPronto } from '../../hooks/usePdfPronto';
import { calcularTotais } from '../../utils/documentos/calculos';
import { hojeEmIso } from '../../utils/documentos/datas';
import { ITEM_VAZIO, MAXIMO_DE_ITENS, type Cliente, type Item } from '../../utils/documentos/partes';
import { chaveDoItem } from '../../utils/documentos/validacao';
import type { Desconto } from '../../utils/documentos/calculos';
import type { Negocio } from '../../utils/documentos/negocio';
import type { Orcamento } from '../../utils/orcamento/armazenamento';
import { errosDoOrcamento, novoOrcamento, trocarNumero } from '../../utils/orcamento/regras';
import {
  documentoDoOrcamento,
  linkDoResumo,
  nomeDoArquivoDoOrcamento,
  oQueFalta,
  resumoDoOrcamento,
} from '../../utils/orcamento/documento';
import { cabeOAtalho, comOAtalho, lerAtalhoDoPreco, lerTextoDosPrecos } from '../../utils/orcamento/atalho';
import { formatarReais } from '../../utils/numeros';
import { tituloComNumero } from '../../utils/documentos/documento';

// O aparelho não muda sozinho durante a visita: não há o que assinar.
const semAssinatura = () => () => undefined;

const ID_DA_AREA = 'seu-orcamento';
const AJUDA_DO_NEGOCIO = 'Fica guardado neste aparelho para os próximos orçamentos.';

export default function OrcamentoView({ children }: { children?: React.ReactNode }) {
  const negocio = useNegocio();
  const orcamento = useOrcamento();
  const dadosDoNegocio = negocio.estado;
  const dados = orcamento.estado;

  // O preço do "Quanto cobrar" (`pricing_data`, só leitura): lido quando a página abre.
  const textoDosPrecos = React.useSyncExternalStore(semAssinatura, lerTextoDosPrecos, () => null);
  const atalho = React.useMemo(() => lerAtalhoDoPreco(textoDosPrecos), [textoDosPrecos]);
  const [usouOAtalho, setUsouOAtalho] = React.useState(false);

  const erros = React.useMemo(() => errosDoOrcamento(dadosDoNegocio, dados), [dadosDoNegocio, dados]);
  const totais = React.useMemo(() => calcularTotais(dados.itens, dados.desconto), [dados.itens, dados.desconto]);
  const { marcar, comecou } = useMedicao('orcamento');
  React.useEffect(() => {
    marcar('visita');
  }, [marcar]);

  // O PDF: só com o orçamento pronto, desenhado 600 ms depois da última mudança.
  const falta = React.useMemo(() => oQueFalta(dadosDoNegocio, dados), [dadosDoNegocio, dados]);
  const pronto = falta.length === 0;
  // O `resultado` conta quando o orçamento passa a estar pronto depois do `comecou`: quem volta com o
  // orçamento pronto guardado não conta.
  const estavaPronto = React.useRef(pronto);
  React.useEffect(() => {
    if (pronto && !estavaPronto.current && comecou) marcar('resultado');
    estavaPronto.current = pronto;
  }, [pronto, comecou, marcar]);
  const documento = React.useMemo(
    () => (pronto ? documentoDoOrcamento(dadosDoNegocio, dados) : null),
    [pronto, dadosDoNegocio, dados],
  );
  const pdf = usePdfPronto(documento, nomeDoArquivoDoOrcamento(dados.numero, dados.cliente.nome));
  const valorDaBarra = dados.itens.some((item) => item.valorCentavos > 0) ? formatarReais(totais.total / 100) : 'Falta pouco';
  const resumo = pronto ? resumoDoOrcamento(dadosDoNegocio, dados) : '';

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
  const semErrosDosItens = () => setVisiveis((atual) => new Set([...atual].filter((chave) => !chave.startsWith('itens.'))));

  // Qualquer toque da pessoa tira o "Pronto, apagamos tudo.".
  const mudarNegocio = (parte: Partial<Negocio>) => {
    marcar('comecou');
    setApagou(false);
    negocio.mudar((atual) => ({ ...atual, ...parte }));
  };
  const mudarOrcamento = (atualizar: (atual: Orcamento) => Orcamento) => {
    marcar('comecou');
    setApagou(false);
    orcamento.mudar(atualizar);
  };
  const mudarItem = (indice: number, parte: Partial<Item>) =>
    mudarOrcamento((atual) => ({ ...atual, itens: atual.itens.map((item, i) => (i === indice ? { ...item, ...parte } : item)) }));
  const adicionarItem = () =>
    mudarOrcamento((atual) => (atual.itens.length >= MAXIMO_DE_ITENS ? atual : { ...atual, itens: [...atual.itens, ITEM_VAZIO] }));
  // Com um item só, remover o limpa: a lista nunca fica sem item.
  const removerItem = (indice: number) => {
    semErrosDosItens();
    mudarOrcamento((atual) => ({
      ...atual,
      itens: atual.itens.length === 1 ? [ITEM_VAZIO] : atual.itens.filter((_, i) => i !== indice),
    }));
  };
  const usarOAtalho = () => {
    if (!atalho) return;
    setUsouOAtalho(true);
    mudarOrcamento((atual) => (cabeOAtalho(atual.itens) ? { ...atual, itens: comOAtalho(atual.itens, atalho) } : atual));
  };
  const mudarDesconto = (desconto: Desconto) => mudarOrcamento((atual) => ({ ...atual, desconto }));
  const mudarCliente = (parte: Partial<Cliente>) => mudarOrcamento((atual) => ({ ...atual, cliente: { ...atual.cliente, ...parte } }));

  const sairDoItem = (indice: number | null) =>
    sairDe(indice === null ? ['desconto'] : (['descricao', 'quantidade', 'valorCentavos'] as const).map((campo) => chaveDoItem(indice, campo)));

  const novo = () => {
    setApagou(false);
    setVisiveis(new Set());
    orcamento.mudar((atual) => novoOrcamento(atual, hojeEmIso()));
    // As duas chaves ficam gravadas: o negócio segue o mesmo, o orçamento já é o novo.
    negocio.gravarAgora();
  };
  const apagarTudo = () => {
    negocio.apagar();
    orcamento.apagar();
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
          <h1 className="m-0 text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-ui-ink">Gerador de orçamento</h1>
          <p className="m-0 text-base leading-normal text-ui-muted">
            Monte o orçamento no celular e mande em PDF pelo WhatsApp. Grátis, sem cadastro e sem anúncio.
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
              cliente={dados.cliente}
              onMudar={mudarCliente}
              erroDe={(campo) => erroDe(`cliente.${campo}`)}
              onSair={(campo) => sairDe([`cliente.${campo}`])}
            />

            <Bloco numero={3} titulo="O que você vai fazer ou vender">
              {atalho && !usouOAtalho && cabeOAtalho(dados.itens) && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-ui-surface px-3.5 py-2.5">
                  <p className="m-0 text-[13px] leading-[1.4] text-ui-ink">
                    Usar o preço do Quanto cobrar: {atalho.nome}, {formatarReais(atalho.precoCentavos / 100)}
                  </p>
                  <Botao variante="contorno" retangular className="!min-h-9 !px-4 !text-sm" onClick={usarOAtalho}>
                    Usar
                  </Botao>
                </div>
              )}
              <ItensDoDocumento
                itens={dados.itens}
                onMudarItem={mudarItem}
                onAdicionar={adicionarItem}
                onRemover={removerItem}
                desconto={dados.desconto}
                onMudarDesconto={mudarDesconto}
                totais={totais}
                erroDe={erroDe}
                onSair={sairDoItem}
              />
            </Bloco>

            <BlocoDasCondicoes
              numero={4}
              orcamento={dados}
              onMudar={(parte) => mudarOrcamento((atual) => ({ ...atual, ...parte }))}
              onMudarNumero={(numero) => mudarOrcamento((atual) => trocarNumero(atual, numero))}
              erroDe={erroDe}
              onSair={(campo) => sairDe([campo])}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <Bloco id={ID_DA_AREA} titulo="Seu orçamento">
              {!pronto && (
                <p className="m-0 text-sm leading-[1.45] text-ui-muted">Para gerar o PDF, falta: {falta.join(', ')}</p>
              )}
              {documento && <PreviaDoDocumento documento={documento} rotulo="Prévia do orçamento" />}
              <AcoesDoPdf
                pdf={pdf}
                titulo={tituloComNumero({ titulo: 'Orçamento', numero: dados.numero })}
                resumo={resumo}
                linkDoResumo={pronto ? linkDoResumo(dados.cliente.telefone, resumo) : ''}
                aoEnviar={() => marcar('baixou')}
              />
              <section aria-label="Dados deste aparelho" className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-x-[22px] gap-y-1.5">
                  <Botao variante="link" className="!font-semibold !text-ui-brand-blue !no-underline" onClick={novo}>
                    Novo orçamento
                  </Botao>
                  {!confirmando && (
                    <Botao variante="link" className="!font-semibold !text-ui-brand-blue !no-underline" onClick={() => setConfirmando(true)}>
                      Apagar tudo deste aparelho
                    </Botao>
                  )}
                </div>
                {confirmando && (
                  <div className="flex max-w-[640px] flex-col gap-3 rounded-lg bg-ui-bg p-3.5">
                    <p className="m-0 text-[15px] font-medium text-ui-ink">Apagar os dados do seu negócio e o orçamento deste aparelho?</p>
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

        <p className="m-0 text-[15px] leading-normal text-ui-muted">
          O cliente pagou? Faça o recibo:{' '}
          <Link href="/gerador-de-recibo" className="font-semibold text-ui-brand-blue">
            Gerador de recibo
          </Link>
        </p>

        {children && (
          <Recolhivel titulo="Como fazer um orçamento que o cliente aprova" variante="cartao" seta onAbrir={() => marcar('guia')}>
            <div>{children}</div>
          </Recolhivel>
        )}

        <Convite
          texto="Quer que o cliente encontre seus serviços e preços antes de pedir orçamento? Crie a sua página."
          link="Criar minha página"
          href="https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=orcamento"
          onClick={() => marcar('convite')}
        />
      </main>

      <BarraDoResultado rotulo="Total" valor={valorDaBarra} alvoId={ID_DA_AREA} />

      <Footer />
    </div>
  );
}
