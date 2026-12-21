'use client';

import { Bloco } from '../ui/Bloco';
import { CampoDoDocumento } from '../documentos/CampoDoDocumento';
import { EscolhaMultipla, EscolhaUnica } from '../documentos/Escolhas';
import { dataDeValidade } from '../../utils/documentos/datas';
import { FORMAS_DE_PAGAMENTO, ROTULOS_DAS_FORMAS, type FormaDePagamento } from '../../utils/documentos/formas';
import { DIAS_DE_VALIDADE, MAXIMO_DO_NUMERO, type Orcamento } from '../../utils/orcamento/armazenamento';

export const LIMITES_DAS_CONDICOES = { condicoes: 300, prazo: 200, observacoes: 500 } as const;

const OPCOES_DE_VALIDADE = DIAS_DE_VALIDADE.map((dias) => ({ valor: dias, rotulo: `${dias} dias` }));
const OPCOES_DE_FORMAS = FORMAS_DE_PAGAMENTO.map((forma) => ({ valor: forma, rotulo: ROTULOS_DAS_FORMAS[forma] }));

interface BlocoDasCondicoesProps {
  numero: number;
  orcamento: Orcamento;
  onMudar: (parte: Partial<Orcamento>) => void;
  onMudarNumero: (numero: number) => void;
  /** O erro do número (`numero`) ou da data (`emissao`), só quando já é hora de mostrar. */
  erroDe: (campo: 'numero' | 'emissao') => string | undefined;
  /** A pessoa saiu do número ou da data. */
  onSair: (campo: 'numero' | 'emissao') => void;
}

/** O bloco "Condições": número, data, validade, formas de pagamento e os três textos (S1 AC 12 e 13). */
export function BlocoDasCondicoes({ numero, orcamento, onMudar, onMudarNumero, erroDe, onSair }: BlocoDasCondicoesProps) {
  const validade = dataDeValidade(orcamento.emissao, orcamento.validadeDias);
  const alternar = (forma: FormaDePagamento) =>
    onMudar({
      // Marcar uma forma a põe de volta na ordem da lista, a mesma do PDF.
      formas: orcamento.formas.includes(forma)
        ? orcamento.formas.filter((outra) => outra !== forma)
        : FORMAS_DE_PAGAMENTO.filter((outra) => outra === forma || orcamento.formas.includes(outra)),
    });

  return (
    <Bloco numero={numero} titulo="Condições">
      <div className="grid grid-cols-2 gap-3">
        <CampoDoDocumento
          rotulo="Orçamento nº"
          valor={orcamento.numero === 0 ? '' : String(orcamento.numero)}
          // Só dígitos, até 6: o número vai de 1 a 999999.
          onChange={(texto) => onMudarNumero(Number(texto.replace(/\D/g, '').slice(0, String(MAXIMO_DO_NUMERO).length)))}
          maxLength={String(MAXIMO_DO_NUMERO).length}
          inputMode="numeric"
          erro={erroDe('numero')}
          onBlur={() => onSair('numero')}
        />
        <CampoDoDocumento
          rotulo="Data"
          tipo="data"
          valor={orcamento.emissao}
          onChange={(emissao) => onMudar({ emissao })}
          erro={erroDe('emissao')}
          onBlur={() => onSair('emissao')}
        />
      </div>

      <div className="flex flex-col gap-2">
        <EscolhaUnica
          legenda="Válido por"
          opcoes={OPCOES_DE_VALIDADE}
          valor={orcamento.validadeDias}
          onChange={(validadeDias) => onMudar({ validadeDias })}
        />
        {validade !== '' && <p className="m-0 text-sm text-ui-muted">Válido até {validade}</p>}
      </div>

      <EscolhaMultipla legenda="Formas de pagamento" opcoes={OPCOES_DE_FORMAS} marcadas={orcamento.formas} onAlternar={alternar} />

      <CampoDoDocumento
        rotulo="Condições de pagamento (opcional)"
        tipo="longo"
        valor={orcamento.condicoes}
        onChange={(condicoes) => onMudar({ condicoes })}
        maxLength={LIMITES_DAS_CONDICOES.condicoes}
        placeholder="Ex.: 50% na aprovação e 50% na entrega"
      />
      <CampoDoDocumento
        rotulo="Prazo de entrega (opcional)"
        tipo="longo"
        valor={orcamento.prazo}
        onChange={(prazo) => onMudar({ prazo })}
        maxLength={LIMITES_DAS_CONDICOES.prazo}
        placeholder="Ex.: 10 dias úteis depois da aprovação"
      />
      <CampoDoDocumento
        rotulo="Observações (opcional)"
        tipo="area"
        valor={orcamento.observacoes}
        onChange={(observacoes) => onMudar({ observacoes })}
        maxLength={LIMITES_DAS_CONDICOES.observacoes}
      />
    </Bloco>
  );
}
