// Apoio dos testes do gerador de recibo: a chave do aparelho, o recibo do exemplo do plano e a página aberta.
import { render, screen } from '@testing-library/react';
import ReciboView from '@/app/gerador-de-recibo/ReciboView';

export const CHAVE_RECIBO = 'tools-recibo:v1';

/** O recibo do exemplo da captura, como é guardado (door 2). */
export const RECIBO_DO_EXEMPLO = {
  numero: 7,
  proximoNumero: 8,
  data: '2026-12-19',
  pagador: { nome: 'Maria José Souza', telefone: '11912345678', documento: '12345678909', endereco: '' },
  valorCentavos: 35091,
  referente: 'Cortina de linho sob medida, 2,80 m × 2,60 m; Instalação do trilho (orçamento nº 12)',
  forma: 'pix',
  cidade: 'São Paulo - SP',
  observacoes: '',
  assinante: 'Ana Paula Ribeiro',
};

export const abrir = () => render(<ReciboView />);

export const bloco = (titulo: string) => screen.getByRole('region', { name: titulo });

/** A linha "Por extenso: ..." inteira, ou `null` quando ela não está na tela. */
export const porExtenso = () => screen.queryByText(/^Por extenso:/)?.textContent ?? null;
