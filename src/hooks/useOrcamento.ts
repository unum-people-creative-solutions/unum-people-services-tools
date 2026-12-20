'use client';

import { hojeEmIso } from '../utils/documentos/datas';
import {
  apagarOrcamento,
  gravarOrcamento,
  lerOrcamentoDoTexto,
  lerTextoDoOrcamento,
  type Orcamento,
} from '../utils/orcamento/armazenamento';
import { useDoAparelho, type ArmazenamentoDoAparelho } from './useDoAparelho';

/** O texto guardado e o dia de hoje no aparelho: a data de um orçamento novo vem do relógio de quem chega. */
interface Chegada {
  texto: string | null;
  hoje: string;
}

const ARMAZENAMENTO: ArmazenamentoDoAparelho<Chegada, Orcamento> = {
  chegar: () => ({ texto: lerTextoDoOrcamento(), hoje: hojeEmIso() }),
  // O servidor não sabe o dia de quem vai abrir a página: a data chega com o navegador.
  doServidor: { texto: null, hoje: '' },
  vazia: () => ({ texto: null, hoje: hojeEmIso() }),
  interpretar: ({ texto, hoje }) => lerOrcamentoDoTexto(texto, hoje),
  gravar: gravarOrcamento,
  apagar: apagarOrcamento,
};

/** O orçamento em andamento guardado no aparelho (`tools-orcamento:v1`). */
export const useOrcamento = () => useDoAparelho(ARMAZENAMENTO);
