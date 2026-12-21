'use client';

import { hojeEmIso } from '../utils/documentos/datas';
import {
  apagarRecibo,
  gravarRecibo,
  lerReciboDoTexto,
  lerTextoDoRecibo,
  type Recibo,
} from '../utils/recibo/armazenamento';
import { useDoAparelho, type ArmazenamentoDoAparelho } from './useDoAparelho';

/** O texto guardado e o dia de hoje no aparelho: a data de um recibo novo vem do relógio de quem chega. */
interface Chegada {
  texto: string | null;
  hoje: string;
}

const ARMAZENAMENTO: ArmazenamentoDoAparelho<Chegada, Recibo> = {
  chegar: () => ({ texto: lerTextoDoRecibo(), hoje: hojeEmIso() }),
  // O servidor não sabe o dia de quem vai abrir a página: a data chega com o navegador.
  doServidor: { texto: null, hoje: '' },
  vazia: () => ({ texto: null, hoje: hojeEmIso() }),
  interpretar: ({ texto, hoje }) => lerReciboDoTexto(texto, hoje),
  gravar: gravarRecibo,
  apagar: apagarRecibo,
};

/** O recibo em andamento guardado no aparelho (`tools-recibo:v1`). */
export const useRecibo = () => useDoAparelho(ARMAZENAMENTO);
