import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abrir,
  botao,
  campo,
  CHAVE_ORCAMENTO,
  clicar,
  descricao,
  descricoes,
  digitar,
  escolher,
  fixarHoje,
  guardar,
  marcado,
  ORCAMENTO_DA_MARIA,
  quantidade,
  totalDe,
  valorUnitario,
} from '@/test/orcamento';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const bloco = (titulo: string) => screen.getByRole('region', { name: titulo });
const itensVazios = (n: number) => Array.from({ length: n }, (_, i) => ({ descricao: `Item ${i + 1}`, quantidade: 1, valorCentavos: 100 }));

describe('A página aberta pela primeira vez (S1 AC 1)', () => {
  it('[C1] traz o título, a frase, o link para as ferramentas e os 4 blocos numerados, com um item vazio', () => {
    abrir();
    expect(screen.getByRole('heading', { level: 1, name: 'Gerador de orçamento' })).toBeInTheDocument();
    expect(
      screen.getByText('Monte o orçamento no celular e mande em PDF pelo WhatsApp. Grátis, sem cadastro e sem anúncio.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Todas as ferramentas/ })).toHaveAttribute('href', '/');

    const titulos = ['Seu negócio', 'Para quem é', 'O que você vai fazer ou vender', 'Condições'];
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).slice(0, 4)).toEqual(titulos);
    titulos.forEach((titulo, i) => expect(within(bloco(titulo)).getByText(String(i + 1))).toBeInTheDocument());

    expect(descricoes()).toHaveLength(1);
    expect(descricao(1).value).toBe('');
    expect(quantidade(1).value).toBe('1');
  });
});

describe('O bloco "Para quem é" (S1 AC 5)', () => {
  it('[C11] mostra nome e WhatsApp do cliente à vista e esconde os outros dados num recolhível fechado', () => {
    abrir();
    const dentro = within(bloco('Para quem é'));
    expect(dentro.getByLabelText('Nome do cliente')).toBeInTheDocument();
    expect(dentro.getByLabelText('WhatsApp do cliente (opcional)')).toBeInTheDocument();

    const recolhivel = dentro.getByText('Mais dados do cliente').closest('details') as HTMLDetailsElement;
    expect(recolhivel.open).toBe(false);
    fireEvent.click(dentro.getByText('Mais dados do cliente'));
    expect(recolhivel.open).toBe(true);
    expect(within(recolhivel).getByLabelText('CPF ou CNPJ do cliente (opcional)')).toBeInTheDocument();
    expect(within(recolhivel).getByLabelText('Endereço do cliente (opcional)')).toHaveAttribute('maxLength', '150');
  });
});

describe('Os itens (S1 AC 6 a 8)', () => {
  beforeEach(() => guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA));

  it('[C12] cada item tem Descrição, Qtd., Valor unitário, o total da linha e "Remover item {n}"', () => {
    abrir();
    expect(descricoes()).toHaveLength(2);
    expect(descricao(1)).toHaveAttribute('maxLength', '200');
    expect(descricao(1).value).toBe('Cortina de linho sob medida, 2,80 m × 2,60 m');
    expect(quantidade(1).value).toBe('2');
    expect(valorUnitario(1).value).toBe('150,00');
    expect(screen.getByText('R$ 300,00')).toBeInTheDocument();
    expect(screen.getByText('R$ 89,90')).toBeInTheDocument();
    expect(botao('Remover item 1')).toBeInTheDocument();
    expect(botao('Remover item 2')).toBeInTheDocument();
  });

  it('[C13] embaixo ficam "Adicionar item", "Desconto (opcional)" com R$ ou %, Subtotal, Desconto e Total', () => {
    abrir();
    expect(botao('Adicionar item')).toBeInTheDocument();
    expect(campo('Desconto (opcional)').value).toBe('10');
    expect(screen.getByRole('radio', { name: 'R$' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '%' })).toBeInTheDocument();
    expect(totalDe('Subtotal')).toBe('R$ 389,90');
    expect(totalDe('Desconto')).toBe('− R$ 38,99');
    expect(totalDe('Total')).toBe('R$ 350,91');
  });

  it('[C13] a linha "Desconto" não aparece sem desconto', () => {
    guardar(CHAVE_ORCAMENTO, { ...ORCAMENTO_DA_MARIA, desconto: { tipo: 'reais', valor: 0 } });
    abrir();
    expect(totalDe('Desconto')).toBeNull();
    expect(totalDe('Subtotal')).toBe('R$ 389,90');
    expect(totalDe('Total')).toBe('R$ 389,90');
  });

  it('[C14] "Adicionar item" acrescenta um item vazio de quantidade 1 no fim e põe o foco na Descrição dele', () => {
    abrir();
    clicar('Adicionar item');
    expect(descricoes()).toHaveLength(3);
    expect(descricao(3).value).toBe('');
    expect(quantidade(3).value).toBe('1');
    expect(descricao(3)).toHaveFocus();
    expect(descricao(1).value).toBe('Cortina de linho sob medida, 2,80 m × 2,60 m');
  });

  it('[C15] com 49 itens o botão está habilitado e sem ajuda; com 50 fica desabilitado com a ajuda; remover um o devolve', () => {
    guardar(CHAVE_ORCAMENTO, { ...ORCAMENTO_DA_MARIA, itens: itensVazios(49) });
    abrir();
    expect(botao('Adicionar item')).toBeEnabled();
    expect(screen.queryByText('Até 50 itens por orçamento.')).not.toBeInTheDocument();

    clicar('Adicionar item');
    expect(descricoes()).toHaveLength(50);
    expect(botao('Adicionar item')).toBeDisabled();
    expect(screen.getByText('Até 50 itens por orçamento.')).toBeInTheDocument();

    clicar('Remover item 7');
    expect(descricoes()).toHaveLength(49);
    expect(botao('Adicionar item')).toBeEnabled();
    expect(screen.queryByText('Até 50 itens por orçamento.')).not.toBeInTheDocument();
    // `getByRole` do jsdom é lento com 50 itens na tela: com a suíte inteira em paralelo passava dos 5 s padrão.
  }, 30000);

  it('[C16] "Remover item" no item 2 de 3 tira esse item, renumera os botões e recalcula os totais', () => {
    guardar(CHAVE_ORCAMENTO, {
      ...ORCAMENTO_DA_MARIA,
      itens: [
        { descricao: 'A', quantidade: 1, valorCentavos: 10000 },
        { descricao: 'B', quantidade: 2, valorCentavos: 20000 },
        { descricao: 'C', quantidade: 1, valorCentavos: 30000 },
      ],
    });
    abrir();
    expect(totalDe('Subtotal')).toBe('R$ 800,00');

    clicar('Remover item 2');
    expect(descricoes().map((d) => d.value)).toEqual(['A', 'C']);
    expect(screen.getAllByRole('button', { name: /^Remover item/ }).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Remover item 1',
      'Remover item 2',
    ]);
    expect(totalDe('Subtotal')).toBe('R$ 400,00');
    expect(totalDe('Desconto')).toBe('− R$ 40,00');
    expect(totalDe('Total')).toBe('R$ 360,00');
  });

  it('[C17] com um item só, "Remover item" limpa o item em vez de tirá-lo', () => {
    guardar(CHAVE_ORCAMENTO, { ...ORCAMENTO_DA_MARIA, itens: [{ descricao: 'Cortina', quantidade: 3, valorCentavos: 5000 }] });
    abrir();
    expect(totalDe('Subtotal')).toBe('R$ 150,00');

    clicar('Remover item 1');
    expect(descricoes()).toHaveLength(1);
    expect(descricao(1).value).toBe('');
    expect(quantidade(1).value).toBe('1');
    expect(valorUnitario(1).value).toBe('0,00');
    expect(totalDe('Subtotal')).toBe('R$ 0,00');
  });
});

describe('O desconto na tela (S1 AC 10)', () => {
  beforeEach(() => guardar(CHAVE_ORCAMENTO, { ...ORCAMENTO_DA_MARIA, desconto: { tipo: 'reais', valor: 0 } }));

  it('[C20] a primeira visita traz "R$" escolhido', () => {
    window.localStorage.clear();
    abrir();
    expect(marcado('radio', 'R$')).toBe(true);
    expect(marcado('radio', '%')).toBe(false);
  });

  it('[C20] 10 com "%" mostra − R$ 38,99 e R$ 350,91, e trocar para "R$" mostra − R$ 10,00 e R$ 379,90', () => {
    abrir();
    escolher('%');
    expect(marcado('radio', '%')).toBe(true);
    digitar('Desconto (opcional)', '10');
    expect(totalDe('Desconto')).toBe('− R$ 38,99');
    expect(totalDe('Total')).toBe('R$ 350,91');

    escolher('R$');
    expect(marcado('radio', 'R$')).toBe(true);
    expect(campo('Desconto (opcional)').value).toBe('10');
    expect(totalDe('Desconto')).toBe('− R$ 10,00');
    expect(totalDe('Total')).toBe('R$ 379,90');
  });
});

describe('O bloco "Condições" (S1 AC 12)', () => {
  it('[C28] tem, nesta ordem, Orçamento nº, Data, Válido por, Formas de pagamento e os três textos', () => {
    abrir();
    const dentro = within(bloco('Condições'));
    const elementos = [
      dentro.getByLabelText('Orçamento nº'),
      dentro.getByLabelText('Data'),
      dentro.getByRole('group', { name: 'Válido por' }),
      dentro.getByRole('group', { name: 'Formas de pagamento' }),
      dentro.getByLabelText('Condições de pagamento (opcional)'),
      dentro.getByLabelText('Prazo de entrega (opcional)'),
      dentro.getByLabelText('Observações (opcional)'),
    ];
    for (let i = 1; i < elementos.length; i++) {
      expect(elementos[i - 1].compareDocumentPosition(elementos[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('[C28] "Orçamento nº" é numérico, de no máximo 6 dígitos, e descarta letras e sinais', () => {
    abrir();
    expect(campo('Orçamento nº')).toHaveAttribute('maxLength', '6');
    expect(campo('Orçamento nº').value).toBe('1');
    digitar('Orçamento nº', '1a2-3,4');
    expect(campo('Orçamento nº').value).toBe('1234');
    digitar('Orçamento nº', '1234567');
    expect(campo('Orçamento nº').value).toBe('123456');
  });

  it('[C29] "Válido por" tem 7, 15, 30 e 60 dias, com 15 marcado na primeira visita, e escolher uma troca a marcada', () => {
    abrir();
    const grupo = within(screen.getByRole('group', { name: 'Válido por' }));
    ['7 dias', '15 dias', '30 dias', '60 dias'].forEach((nome, i) =>
      expect(grupo.getAllByRole('radio')[i]).toHaveAccessibleName(nome),
    );
    expect(grupo.getAllByRole('radio')).toHaveLength(4);
    expect(marcado('radio', '15 dias')).toBe(true);
    escolher('30 dias');
    expect(marcado('radio', '30 dias')).toBe(true);
    expect(marcado('radio', '15 dias')).toBe(false);
  });

  it('[C30] "Formas de pagamento" tem 6 caixas, só Pix marcada, e cada uma marca e desmarca, também a última', () => {
    abrir();
    const nomes = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Boleto', 'Transferência'];
    expect(within(screen.getByRole('group', { name: 'Formas de pagamento' })).getAllByRole('checkbox')).toHaveLength(6);
    nomes.forEach((nome) => expect(marcado('checkbox', nome)).toBe(nome === 'Pix'));

    for (const nome of nomes.slice(1)) {
      fireEvent.click(screen.getByRole('checkbox', { name: nome }));
      expect(marcado('checkbox', nome)).toBe(true);
    }
    for (const nome of nomes) {
      fireEvent.click(screen.getByRole('checkbox', { name: nome }));
      expect(marcado('checkbox', nome)).toBe(false);
    }
  });

  it('[C31] mostra os exemplos de condições e de prazo, e Observações é de várias linhas', () => {
    abrir();
    expect(campo('Condições de pagamento (opcional)')).toHaveAttribute('placeholder', 'Ex.: 50% na aprovação e 50% na entrega');
    expect(campo('Prazo de entrega (opcional)')).toHaveAttribute('placeholder', 'Ex.: 10 dias úteis depois da aprovação');
    expect(campo('Observações (opcional)').tagName).toBe('TEXTAREA');
  });
});

describe('Os limites de texto (S1 AC 14)', () => {
  it.each([
    ['Nome do negócio', 80],
    ['Endereço (opcional)', 150],
    ['Chave Pix (opcional)', 77],
    ['E-mail (opcional)', 120],
    ['Endereço do cliente (opcional)', 150],
    ['Condições de pagamento (opcional)', 300],
    ['Prazo de entrega (opcional)', 200],
    ['Observações (opcional)', 500],
  ])('[C32] "%s" aceita até %i caracteres', (rotulo, limite) => {
    abrir();
    expect(campo(rotulo)).toHaveAttribute('maxLength', String(limite));
  });

  it('[C32] "Descrição" do item aceita até 200 caracteres', () => {
    abrir();
    expect(descricao(1)).toHaveAttribute('maxLength', '200');
  });
});
