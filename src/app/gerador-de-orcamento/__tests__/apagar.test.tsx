import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abrir,
  botao,
  campo,
  CHAVE_NEGOCIO,
  CHAVE_ORCAMENTO,
  CHAVE_PRECOS,
  clicar,
  descricao,
  descricoes,
  fixarHoje,
  guardar,
  HOJE_ISO,
  marcado,
  NEGOCIO_DA_ANA,
  ORCAMENTO_DA_MARIA,
  quantidade,
  totalDe,
} from '@/test/orcamento';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const PERGUNTA = 'Apagar os dados do seu negócio e o orçamento deste aparelho?';
const PRECOS = '{"servico":{"nome":"Corte e escova","precoDesejado":85},"x": [1, 2]}  ';

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
  guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
  guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA);
  guardar(CHAVE_PRECOS, PRECOS);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('"Apagar tudo deste aparelho" (S1 AC 18)', () => {
  it('[C44] abre a pergunta com "Sim, apagar" e "Cancelar" e não apaga nada antes da resposta', () => {
    abrir();
    expect(screen.queryByText(PERGUNTA)).not.toBeInTheDocument();
    clicar('Apagar tudo deste aparelho');
    expect(screen.getByText(PERGUNTA)).toBeInTheDocument();
    expect(botao('Sim, apagar')).toBeInTheDocument();
    expect(botao('Cancelar')).toBeInTheDocument();
    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).not.toBeNull();
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).not.toBeNull();
    expect(campo('Nome do cliente').value).toBe('Maria José Souza');
  });

  it('[C45] "Cancelar" fecha a pergunta sem apagar nada', () => {
    const negocio = window.localStorage.getItem(CHAVE_NEGOCIO);
    const orcamento = window.localStorage.getItem(CHAVE_ORCAMENTO);
    abrir();
    clicar('Apagar tudo deste aparelho');
    clicar('Cancelar');
    expect(screen.queryByText(PERGUNTA)).not.toBeInTheDocument();
    expect(screen.queryByText('Pronto, apagamos tudo.')).not.toBeInTheDocument();
    expect(botao('Apagar tudo deste aparelho')).toBeInTheDocument();
    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBe(negocio);
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBe(orcamento);
    expect(campo('Nome do cliente').value).toBe('Maria José Souza');
    expect(totalDe('Total')).toBe('R$ 350,91');
    expect(marcado('checkbox', 'Cartão de crédito')).toBe(true);
    // A prévia também diz o nome: o resumo é o do bloco "Seu negócio".
    expect(within(screen.getByRole('region', { name: 'Seu negócio' })).getByText('Ateliê da Ana')).toBeInTheDocument();
  });

  it('[C46] "Sim, apagar" remove as duas chaves, volta ao estado da primeira visita e mostra "Pronto, apagamos tudo."', () => {
    abrir();
    clicar('Apagar tudo deste aparelho');
    clicar('Sim, apagar');

    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBeNull();
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBeNull();
    expect(screen.getByText('Pronto, apagamos tudo.')).toBeInTheDocument();
    expect(screen.queryByText(PERGUNTA)).not.toBeInTheDocument();

    // O estado da primeira visita: campos do negócio à mostra e vazios, sem logo, um item vazio, 15 dias,
    // só Pix, R$, hoje e número 1.
    expect(campo('Nome do negócio').value).toBe('');
    expect(campo('CPF ou CNPJ (opcional)').value).toBe('');
    expect(campo('WhatsApp (opcional)').value).toBe('');
    expect(campo('E-mail (opcional)').value).toBe('');
    expect(campo('Endereço (opcional)').value).toBe('');
    expect(campo('Chave Pix (opcional)').value).toBe('');
    expect(screen.queryByAltText('Logo do negócio')).not.toBeInTheDocument();
    expect(botao('Escolher logo (opcional)')).toBeInTheDocument();
    expect(campo('Nome do cliente').value).toBe('');
    expect(descricoes()).toHaveLength(1);
    expect(descricao(1).value).toBe('');
    expect(quantidade(1).value).toBe('1');
    expect(marcado('radio', '15 dias')).toBe(true);
    ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Boleto', 'Transferência'].forEach((nome) =>
      expect(marcado('checkbox', nome)).toBe(nome === 'Pix'),
    );
    expect(marcado('radio', 'R$')).toBe(true);
    expect(campo('Data').value).toBe(HOJE_ISO);
    expect(campo('Orçamento nº').value).toBe('1');
    expect(campo('Condições de pagamento (opcional)').value).toBe('');
    expect(totalDe('Total')).toBe('R$ 0,00');
  });

  it('[C46] depois de apagar, abrir a página de novo não traz nada de volta', () => {
    const { unmount } = abrir();
    clicar('Apagar tudo deste aparelho');
    clicar('Sim, apagar');
    unmount();
    abrir();
    expect(campo('Nome do negócio').value).toBe('');
    expect(campo('Nome do cliente').value).toBe('');
  });

  it('[C46] a mensagem "Pronto, apagamos tudo." some na próxima mudança', () => {
    abrir();
    clicar('Apagar tudo deste aparelho');
    clicar('Sim, apagar');
    expect(screen.getByText('Pronto, apagamos tudo.')).toBeInTheDocument();
    fireEvent.change(campo('Nome do cliente'), { target: { value: 'João' } });
    expect(screen.queryByText('Pronto, apagamos tudo.')).not.toBeInTheDocument();
  });

  it('[C47] não toca em pricing_data: o texto guardado fica igual, byte a byte', () => {
    abrir();
    clicar('Apagar tudo deste aparelho');
    clicar('Sim, apagar');
    expect(window.localStorage.getItem(CHAVE_PRECOS)).toBe(PRECOS);
  });
});
