'use client';

import {
  apagarNegocio,
  gravarNegocio,
  lerNegocioDoTexto,
  lerTextoDoNegocio,
  type Negocio,
} from '../utils/documentos/negocio';
import { useDoAparelho, type ArmazenamentoDoAparelho } from './useDoAparelho';

const ARMAZENAMENTO: ArmazenamentoDoAparelho<string | null, Negocio> = {
  chegar: lerTextoDoNegocio,
  doServidor: null,
  vazia: () => null,
  interpretar: lerNegocioDoTexto,
  gravar: gravarNegocio,
  apagar: apagarNegocio,
};

/** Os dados do negócio guardados no aparelho (`tools-negocio:v1`), os mesmos do orçamento e do recibo. */
export const useNegocio = () => useDoAparelho(ARMAZENAMENTO);
