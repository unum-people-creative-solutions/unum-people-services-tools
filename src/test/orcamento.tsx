// Apoio dos testes do gerador de orçamento: o relógio fixado, as chaves do aparelho, os dados de exemplo
// do plano e atalhos para achar e preencher os campos pelo rótulo.
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import OrcamentoView from '@/app/gerador-de-orcamento/OrcamentoView';

export const CHAVE_NEGOCIO = 'tools-negocio:v1';
export const CHAVE_ORCAMENTO = 'tools-orcamento:v1';
export const CHAVE_PRECOS = 'pricing_data';

/** Sábado, 19/12/2026. O relógio dos testes fica aqui; só `Date` é falsa, os temporizadores seguem reais. */
export const HOJE_ISO = '2026-12-19';
export const fixarHoje = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 19, 10, 0, 0));
};

export const LOGO = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', largura: 200, altura: 60 };

/** O negócio do exemplo da captura, como é guardado (door 2). */
export const NEGOCIO_DA_ANA = {
  nome: 'Ateliê da Ana',
  documento: '12345678000190',
  telefone: '11987654321',
  email: 'ana@ateliedaana.com.br',
  endereco: 'Rua das Flores, 120 - Vila Mariana, São Paulo - SP',
  pix: 'ana@ateliedaana.com.br',
  logo: LOGO,
};

/** O orçamento do exemplo da captura, como é guardado (door 2): subtotal 38990, 10% de desconto, total 35091. */
export const ORCAMENTO_DA_MARIA = {
  numero: 12,
  proximoNumero: 13,
  emissao: HOJE_ISO,
  validadeDias: 15,
  cliente: { nome: 'Maria José Souza', telefone: '11912345678', documento: '', endereco: '' },
  itens: [
    { descricao: 'Cortina de linho sob medida, 2,80 m × 2,60 m', quantidade: 2, valorCentavos: 15000 },
    { descricao: 'Instalação do trilho', quantidade: 1, valorCentavos: 8990 },
  ],
  desconto: { tipo: 'percentual', valor: 10 },
  formas: ['pix', 'credito'],
  condicoes: '50% na aprovação e 50% na entrega',
  prazo: '10 dias úteis depois da aprovação',
  observacoes: '',
};

export const guardar = (chave: string, valor: unknown) =>
  window.localStorage.setItem(chave, typeof valor === 'string' ? valor : JSON.stringify(valor));

/** O JSON guardado na chave, ou `null` se a chave não existe. */
export const guardado = (chave: string) => {
  const texto = window.localStorage.getItem(chave);
  return texto === null ? null : JSON.parse(texto);
};

export const abrir = () => render(<OrcamentoView />);

export const campo = (rotulo: string) => screen.getByLabelText(rotulo) as HTMLInputElement;
export const digitar = (rotulo: string, valor: string) => fireEvent.change(campo(rotulo), { target: { value: valor } });
/** Digita e sai do campo: é quando o erro aparece. */
export const digitarESair = (rotulo: string, valor: string) => {
  digitar(rotulo, valor);
  fireEvent.blur(campo(rotulo));
};
export const botao = (nome: string) => screen.getByRole('button', { name: nome });
export const clicar = (nome: string) => fireEvent.click(botao(nome));

const doItem = (rotulo: string, n: number) => screen.getAllByLabelText(rotulo)[n - 1] as HTMLInputElement;
export const descricao = (n: number) => doItem('Descrição', n);
export const quantidade = (n: number) => doItem('Qtd.', n);
export const valorUnitario = (n: number) => doItem('Valor unitário', n);
export const descricoes = () => screen.queryAllByLabelText('Descrição') as HTMLInputElement[];

/** O valor da linha de totais ("Subtotal", "Desconto" ou "Total"), ou `null` se a linha não existe. */
export const totalDe = (rotulo: 'Subtotal' | 'Desconto' | 'Total') =>
  screen.queryByText(rotulo, { selector: 'dt' })?.nextElementSibling?.textContent ?? null;

export const marcado = (papel: 'radio' | 'checkbox', nome: string) =>
  (screen.getByRole(papel, { name: nome }) as HTMLInputElement).checked;
export const escolher = (nome: string) => fireEvent.click(screen.getByRole('radio', { name: nome }));
