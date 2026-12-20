'use client';

import React from 'react';
import { Bloco } from '../ui/Bloco';
import { CampoDoDocumento } from '../documentos/CampoDoDocumento';
import { EscolhaUnica } from '../documentos/Escolhas';
import { formatarReais, lerNumero } from '../../utils/numeros';
import { NUMERO_MAXIMO } from '../../utils/documentos/validacao';
import { FORMAS_DE_PAGAMENTO, ROTULOS_DAS_FORMAS } from '../../utils/orcamento/armazenamento';
import { LIMITES_DO_RECIBO, type Recibo } from '../../utils/recibo/armazenamento';
import { valorPorExtenso } from '../../utils/recibo/extenso';

const OPCOES_DE_FORMAS = FORMAS_DE_PAGAMENTO.map((forma) => ({ valor: forma, rotulo: ROTULOS_DAS_FORMAS[forma] }));

type CampoComErro = 'valor' | 'numero' | 'data';

interface BlocoDoPagamentoProps {
  numero: number;
  recibo: Recibo;
  onMudar: (parte: Partial<Recibo>) => void;
  onMudarNumero: (numero: number) => void;
  /** O erro de cada campo, só quando já é hora de mostrar. */
  erroDe: (campo: CampoComErro) => string | undefined;
  onSair: (campo: CampoComErro) => void;
}

/** O que a pessoa digitou no valor, em centavos inteiros: "350,91" e "R$ 350,91" dão 35091. */
const centavosDoTexto = (texto: string) => Math.max(0, Math.round(lerNumero(texto) * 100));

/** O bloco "O pagamento": valor com o extenso, a que se refere, forma, número, data, cidade e observações (S1 AC 4). */
export function BlocoDoPagamento({ numero, recibo, onMudar, onMudarNumero, erroDe, onSair }: BlocoDoPagamentoProps) {
  // Enquanto a pessoa digita, o campo mostra o que ela digitou; ao sair, o valor formatado ("R$ 350,91").
  const [digitando, setDigitando] = React.useState<string | null>(null);
  const formatado = recibo.valorCentavos > 0 ? formatarReais(recibo.valorCentavos / 100) : '';
  // Um valor que mudou por outro caminho ("Novo recibo", "Apagar tudo") não deixa o texto digitado para trás.
  const valorNoCampo = digitando !== null && centavosDoTexto(digitando) === recibo.valorCentavos ? digitando : formatado;
  const extenso = valorPorExtenso(recibo.valorCentavos);

  return (
    <Bloco numero={numero} titulo="O pagamento">
      <div className="flex flex-col gap-1.5">
        <CampoDoDocumento
          rotulo="Valor recebido"
          valor={valorNoCampo}
          onChange={(texto) => {
            setDigitando(texto);
            onMudar({ valorCentavos: centavosDoTexto(texto) });
          }}
          onBlur={() => {
            setDigitando(null);
            onSair('valor');
          }}
          inputMode="decimal"
          erro={erroDe('valor')}
        />
        {extenso !== '' && (
          <p className="m-0 text-[13px] leading-[1.45] text-ui-muted">
            Por extenso: <b className="font-medium text-ui-ink">{extenso}</b>
          </p>
        )}
      </div>
      <CampoDoDocumento
        rotulo="Referente a"
        tipo="longo"
        valor={recibo.referente}
        onChange={(referente) => onMudar({ referente })}
        maxLength={LIMITES_DO_RECIBO.referente}
        placeholder="Ex.: conserto da geladeira"
      />
      <EscolhaUnica
        legenda="Forma de pagamento"
        estilo="pilulas"
        opcoes={OPCOES_DE_FORMAS}
        valor={recibo.forma}
        onChange={(forma) => onMudar({ forma })}
      />
      <div className="grid grid-cols-2 gap-3">
        <CampoDoDocumento
          rotulo="Recibo nº"
          valor={recibo.numero === 0 ? '' : String(recibo.numero)}
          // Só dígitos, até 6: o número vai de 1 a 999999.
          onChange={(texto) => onMudarNumero(Number(texto.replace(/\D/g, '').slice(0, String(NUMERO_MAXIMO).length)))}
          maxLength={String(NUMERO_MAXIMO).length}
          inputMode="numeric"
          erro={erroDe('numero')}
          onBlur={() => onSair('numero')}
        />
        <CampoDoDocumento
          rotulo="Data do pagamento"
          tipo="data"
          valor={recibo.data}
          onChange={(data) => onMudar({ data })}
          erro={erroDe('data')}
          onBlur={() => onSair('data')}
        />
      </div>
      <CampoDoDocumento
        rotulo="Cidade (opcional)"
        tipo="longo"
        valor={recibo.cidade}
        onChange={(cidade) => onMudar({ cidade })}
        maxLength={LIMITES_DO_RECIBO.cidade}
        placeholder="Ex.: Campinas - SP"
      />
      <CampoDoDocumento
        rotulo="Observações (opcional)"
        tipo="area"
        valor={recibo.observacoes}
        onChange={(observacoes) => onMudar({ observacoes })}
        maxLength={LIMITES_DO_RECIBO.observacoes}
      />
    </Bloco>
  );
}
