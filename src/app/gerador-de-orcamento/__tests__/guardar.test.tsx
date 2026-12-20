import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abrir,
  campo,
  CHAVE_NEGOCIO,
  CHAVE_ORCAMENTO,
  clicar,
  descricao,
  digitar,
  escolher,
  fixarHoje,
  guardado,
  guardar,
  HOJE_ISO,
  NEGOCIO_DA_ANA,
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

const abrirEditandoONegocio = () => {
  abrir();
  clicar('Editar');
};

describe('Data, validade e número (S1 AC 12 e 13)', () => {
  it('[C34] "Data" vem com o dia de hoje e mostra "Válido até 03/01/2027" com 15 dias', () => {
    abrir();
    expect(campo('Data').value).toBe(HOJE_ISO);
    expect(screen.getByText('Válido até 03/01/2027')).toBeInTheDocument();
  });

  it('[C34] trocar a data para 30/12/2026 troca o "Válido até" para 14/01/2027', () => {
    abrir();
    digitar('Data', '2026-12-30');
    expect(screen.getByText('Válido até 14/01/2027')).toBeInTheDocument();
  });

  it('[C34] trocar "Válido por" para 30 dias com a data 19/12/2026 mostra "Válido até 18/01/2027"', () => {
    abrir();
    escolher('30 dias');
    expect(screen.getByText('Válido até 18/01/2027')).toBeInTheDocument();
  });
});

describe('Gravar o negócio (S1 AC 15)', () => {
  const casos: [string, string, string, string][] = [
    ['nome', 'Nome do negócio', 'Ateliê da Ana Costura', 'Ateliê da Ana Costura'],
    ['documento', 'CPF ou CNPJ (opcional)', '98.765.432/0001-10', '98765432000110'],
    ['telefone', 'WhatsApp (opcional)', '(21) 91234-5678', '21912345678'],
    ['email', 'E-mail (opcional)', 'contato@ana.com.br', 'contato@ana.com.br'],
    ['endereco', 'Endereço (opcional)', 'Av. Brasil, 10', 'Av. Brasil, 10'],
    ['pix', 'Chave Pix (opcional)', '11987654321', '11987654321'],
  ];

  it.each(casos)('[C35] mudar o campo %s grava tools-negocio:v1 com ele e os outros intactos', (nome, rotulo, digitado, gravado) => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    abrirEditandoONegocio();
    digitar(rotulo, digitado);
    expect(guardado(CHAVE_NEGOCIO)).toEqual({ ...NEGOCIO_DA_ANA, [nome]: gravado });
  });

  it('[C35] tirar o logo grava logo null e os outros campos intactos', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    abrirEditandoONegocio();
    clicar('Tirar logo');
    expect(guardado(CHAVE_NEGOCIO)).toEqual({ ...NEGOCIO_DA_ANA, logo: null });
  });

  it('[C35] mexer no negócio não grava tools-orcamento:v1', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    abrirEditandoONegocio();
    digitar('Chave Pix (opcional)', 'ana@pix.com');
    expect(guardado(CHAVE_ORCAMENTO)).toBeNull();
  });
});

describe('Gravar o orçamento (S1 AC 15 e 17)', () => {
  beforeEach(() => guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA));

  const trocaItem = (n: number, parte: Record<string, unknown>) => ({
    ...ORCAMENTO_DA_MARIA,
    itens: ORCAMENTO_DA_MARIA.itens.map((item, i) => (i === n - 1 ? { ...item, ...parte } : item)),
  });
  const trocaCliente = (parte: Record<string, unknown>) => ({
    ...ORCAMENTO_DA_MARIA,
    cliente: { ...ORCAMENTO_DA_MARIA.cliente, ...parte },
  });

  // Cada linha: o nome do campo, o que a pessoa faz e o orçamento que fica guardado.
  const casos: [string, () => void, Record<string, unknown>][] = [
    ['numero', () => digitar('Orçamento nº', '40'), { ...ORCAMENTO_DA_MARIA, numero: 40, proximoNumero: 41 }],
    ['emissao', () => digitar('Data', '2026-12-30'), { ...ORCAMENTO_DA_MARIA, emissao: '2026-12-30' }],
    ['validadeDias', () => escolher('60 dias'), { ...ORCAMENTO_DA_MARIA, validadeDias: 60 }],
    [
      'formas',
      () => fireEvent.click(screen.getByRole('checkbox', { name: 'Cartão de crédito' })),
      { ...ORCAMENTO_DA_MARIA, formas: ['pix'] },
    ],
    ['condicoes', () => digitar('Condições de pagamento (opcional)', '30 dias'), { ...ORCAMENTO_DA_MARIA, condicoes: '30 dias' }],
    ['prazo', () => digitar('Prazo de entrega (opcional)', '5 dias'), { ...ORCAMENTO_DA_MARIA, prazo: '5 dias' }],
    ['observacoes', () => digitar('Observações (opcional)', 'Linha 1\nLinha 2'), { ...ORCAMENTO_DA_MARIA, observacoes: 'Linha 1\nLinha 2' }],
    ['cliente.nome', () => digitar('Nome do cliente', 'João Lima'), trocaCliente({ nome: 'João Lima' })],
    ['cliente.telefone', () => digitar('WhatsApp do cliente (opcional)', '(21) 98888-7777'), trocaCliente({ telefone: '21988887777' })],
    ['cliente.documento', () => digitar('CPF ou CNPJ do cliente (opcional)', '123.456.789-09'), trocaCliente({ documento: '12345678909' })],
    ['cliente.endereco', () => digitar('Endereço do cliente (opcional)', 'Rua B, 2'), trocaCliente({ endereco: 'Rua B, 2' })],
    ['item.descricao', () => fireEvent.change(descricao(1), { target: { value: 'Persiana' } }), trocaItem(1, { descricao: 'Persiana' })],
    ['item.quantidade', () => fireEvent.change(quantidade(2), { target: { value: '3' } }), trocaItem(2, { quantidade: 3 })],
    ['item.valorCentavos', () => fireEvent.change(valorUnitario(1), { target: { value: '200' } }), trocaItem(1, { valorCentavos: 20000 })],
    ['desconto.tipo', () => escolher('R$'), { ...ORCAMENTO_DA_MARIA, desconto: { tipo: 'reais', valor: 1000 } }],
    ['desconto.valor', () => digitar('Desconto (opcional)', '15'), { ...ORCAMENTO_DA_MARIA, desconto: { tipo: 'percentual', valor: 15 } }],
  ];

  it.each(casos)('[C36] mudar %s grava tools-orcamento:v1 com ele e os outros intactos', (_nome, mudar, esperado) => {
    abrir();
    mudar();
    expect(guardado(CHAVE_ORCAMENTO)).toEqual(esperado);
  });

  it('[C36] mexer no orçamento não grava tools-negocio:v1', () => {
    abrir();
    digitar('Prazo de entrega (opcional)', '5 dias');
    expect(guardado(CHAVE_NEGOCIO)).toBeNull();
  });

  it('[C36] trocar o número para 40 e depois para 7 grava o seguinte a cada vez', () => {
    abrir();
    digitar('Orçamento nº', '40');
    expect(guardado(CHAVE_ORCAMENTO)).toMatchObject({ numero: 40, proximoNumero: 41 });
    digitar('Orçamento nº', '7');
    expect(guardado(CHAVE_ORCAMENTO)).toMatchObject({ numero: 7, proximoNumero: 8 });
  });

  it('[C36] apagar o número deixa o seguinte como estava', () => {
    abrir();
    digitar('Orçamento nº', '');
    expect(guardado(CHAVE_ORCAMENTO)).toMatchObject({ proximoNumero: 13 });
  });
});

describe('O que é gravado segue o door 2 (door 2)', () => {
  it('[C37] dinheiro em centavos inteiros, quantidade número e só os campos do door 2', () => {
    abrir();
    fireEvent.change(descricao(1), { target: { value: 'Conserto' } });
    fireEvent.change(quantidade(1), { target: { value: '2,5' } });
    fireEvent.change(valorUnitario(1), { target: { value: '150' } });
    const gravado = guardado(CHAVE_ORCAMENTO);
    expect(gravado.itens).toEqual([{ descricao: 'Conserto', quantidade: 2.5, valorCentavos: 15000 }]);
    expect(Object.keys(gravado).sort()).toEqual([
      'cliente',
      'condicoes',
      'desconto',
      'emissao',
      'formas',
      'itens',
      'numero',
      'observacoes',
      'prazo',
      'proximoNumero',
      'validadeDias',
    ]);
    expect(Object.keys(gravado.cliente).sort()).toEqual(['documento', 'endereco', 'nome', 'telefone']);
    expect(Object.keys(gravado.itens[0]).sort()).toEqual(['descricao', 'quantidade', 'valorCentavos']);
  });

  it('[C37] 3 itens de R$ 0,10 somam 30 centavos exatos', () => {
    abrir();
    clicar('Adicionar item');
    clicar('Adicionar item');
    for (const n of [1, 2, 3]) {
      fireEvent.change(descricao(n), { target: { value: `Item ${n}` } });
      fireEvent.change(valorUnitario(n), { target: { value: '0,10' } });
    }
    expect(guardado(CHAVE_ORCAMENTO).itens.map((i: { valorCentavos: number }) => i.valorCentavos)).toEqual([10, 10, 10]);
    expect(totalDe('Subtotal')).toBe('R$ 0,30');
  });

  it('[C37] documento e telefone guardam só dígitos, no negócio e no cliente', () => {
    abrir();
    digitar('CPF ou CNPJ (opcional)', '12.345.678/0001-90');
    digitar('WhatsApp (opcional)', '(11) 98765-4321');
    digitar('CPF ou CNPJ do cliente (opcional)', '123.456.789-09');
    digitar('WhatsApp do cliente (opcional)', '(11) 91234-5678');
    expect(guardado(CHAVE_NEGOCIO)).toMatchObject({ documento: '12345678000190', telefone: '11987654321' });
    expect(guardado(CHAVE_ORCAMENTO).cliente).toMatchObject({ documento: '12345678909', telefone: '11912345678' });
    expect(Object.keys(guardado(CHAVE_NEGOCIO)).sort()).toEqual(['documento', 'email', 'endereco', 'logo', 'nome', 'pix', 'telefone']);
  });

  it('[C37] as formas guardam os ids e o tipo do desconto guarda reais ou percentual', () => {
    abrir();
    for (const nome of ['Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Boleto', 'Transferência']) {
      fireEvent.click(screen.getByRole('checkbox', { name: nome }));
    }
    expect(guardado(CHAVE_ORCAMENTO).formas).toEqual(['pix', 'dinheiro', 'credito', 'debito', 'boleto', 'transferencia']);
    expect(guardado(CHAVE_ORCAMENTO).desconto.tipo).toBe('reais');
    escolher('%');
    expect(guardado(CHAVE_ORCAMENTO).desconto.tipo).toBe('percentual');
  });
});

describe('O desconto guardado (door 6)', () => {
  const comDesconto = (desconto: unknown) => guardar(CHAVE_ORCAMENTO, { ...ORCAMENTO_DA_MARIA, desconto });

  it('[C117] 10 digitado em "R$" grava centavos e 7,5 digitado em "%" grava 7.5', () => {
    comDesconto({ tipo: 'reais', valor: 0 });
    abrir();
    digitar('Desconto (opcional)', '10');
    expect(guardado(CHAVE_ORCAMENTO).desconto).toEqual({ tipo: 'reais', valor: 1000 });
    escolher('%');
    digitar('Desconto (opcional)', '7,5');
    expect(guardado(CHAVE_ORCAMENTO).desconto).toEqual({ tipo: 'percentual', valor: 7.5 });
  });

  it('[C117] trocar de "R$" para "%" mantém o número que a pessoa vê: 1050 centavos viram 10,5', () => {
    comDesconto({ tipo: 'reais', valor: 1050 });
    abrir();
    escolher('%');
    expect(campo('Desconto (opcional)').value).toBe('10,5');
    expect(guardado(CHAVE_ORCAMENTO).desconto).toEqual({ tipo: 'percentual', valor: 10.5 });
  });

  it('[C117] trocar de "%" para "R$" mantém o número que a pessoa vê: 7,5 viram 750 centavos', () => {
    comDesconto({ tipo: 'percentual', valor: 7.5 });
    abrir();
    escolher('R$');
    expect(campo('Desconto (opcional)').value).toBe('7,5');
    expect(guardado(CHAVE_ORCAMENTO).desconto).toEqual({ tipo: 'reais', valor: 750 });
  });

  it('[C117] o desconto guardado em reais aparece no campo em reais, não em centavos', () => {
    comDesconto({ tipo: 'reais', valor: 1250 });
    abrir();
    expect(campo('Desconto (opcional)').value).toBe('12,5');
    expect(totalDe('Desconto')).toBe('− R$ 12,50');
  });
});

describe('Voltar igual (S1 AC 15, ciclo de vida do dado)', () => {
  const ESTRANHO = '  Ana & Cia <b>"x"</b> \'y\' 🎉  ';

  const preencher = () => {
    clicar('Editar');
    digitar('Nome do negócio', ESTRANHO);
    digitar('Endereço (opcional)', ESTRANHO + 'rua');
    digitar('Chave Pix (opcional)', ESTRANHO + 'pix');
    digitar('Nome do cliente', ESTRANHO + 'cliente');
    fireEvent.change(descricao(1), { target: { value: ESTRANHO + 'item' } });
    digitar('Condições de pagamento (opcional)', ESTRANHO + 'cond');
    digitar('Prazo de entrega (opcional)', ESTRANHO + 'prazo');
    digitar('Observações (opcional)', ESTRANHO + 'obs\n2ª linha');
  };

  it('[C38] o que a pessoa digitou volta igual depois de salvar, reabrir e salvar de novo', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    const { unmount } = abrir();
    preencher();
    const primeira = { negocio: window.localStorage.getItem(CHAVE_NEGOCIO), orcamento: window.localStorage.getItem(CHAVE_ORCAMENTO) };
    unmount();

    abrir();
    expect(campo('Nome do cliente').value).toBe(ESTRANHO + 'cliente');
    expect(descricao(1).value).toBe(ESTRANHO + 'item');
    expect(campo('Condições de pagamento (opcional)').value).toBe(ESTRANHO + 'cond');
    expect(campo('Prazo de entrega (opcional)').value).toBe(ESTRANHO + 'prazo');
    expect(campo('Observações (opcional)').value).toBe(ESTRANHO + 'obs\n2ª linha');
    clicar('Editar');
    expect(campo('Nome do negócio').value).toBe(ESTRANHO);
    expect(campo('Endereço (opcional)').value).toBe(ESTRANHO + 'rua');
    expect(campo('Chave Pix (opcional)').value).toBe(ESTRANHO + 'pix');

    // A segunda gravação, depois de mexer e desfazer, é o mesmo JSON da primeira.
    digitar('Prazo de entrega (opcional)', 'outro');
    digitar('Prazo de entrega (opcional)', ESTRANHO + 'prazo');
    digitar('Nome do negócio', 'outro');
    digitar('Nome do negócio', ESTRANHO);
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBe(primeira.orcamento);
    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBe(primeira.negocio);
  });

  it('[C38] documento e WhatsApp voltam formatados, e o que não forma CPF, CNPJ nem número volta como está', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    guardar(CHAVE_ORCAMENTO, {
      ...ORCAMENTO_DA_MARIA,
      cliente: { nome: 'M', telefone: '123', documento: '1234567', endereco: '' },
    });
    abrir();
    expect(campo('CPF ou CNPJ (opcional)').value).toBe('12.345.678/0001-90');
    expect(campo('WhatsApp (opcional)').value).toBe('(11) 98765-4321');
    expect(campo('CPF ou CNPJ do cliente (opcional)').value).toBe('1234567');
    expect(campo('WhatsApp do cliente (opcional)').value).toBe('123');
  });

  it('[C38] um CPF e um telefone fixo voltam formatados', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '', documento: '12345678909', telefone: '1134567890' });
    abrir();
    expect(campo('CPF ou CNPJ (opcional)').value).toBe('123.456.789-09');
    expect(campo('WhatsApp (opcional)').value).toBe('(11) 3456-7890');
  });
});

describe('Abrir sem mexer (S1 AC 15)', () => {
  it('[C39] a primeira visita não grava nenhuma das duas chaves', () => {
    const gravar = vi.spyOn(window.localStorage, 'setItem');
    abrir();
    expect(gravar).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBeNull();
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBeNull();
  });

  it('[C39] com dados guardados, abrir não regrava nem muda o texto, byte a byte', () => {
    const negocio = `${JSON.stringify(NEGOCIO_DA_ANA, null, 1)} `;
    const orcamento = `${JSON.stringify({ ...ORCAMENTO_DA_MARIA, validadeDias: 20, extra: 1 })}\n`;
    guardar(CHAVE_NEGOCIO, negocio);
    guardar(CHAVE_ORCAMENTO, orcamento);
    const gravar = vi.spyOn(window.localStorage, 'setItem');
    const apagar = vi.spyOn(window.localStorage, 'removeItem');
    abrir();
    expect(gravar).not.toHaveBeenCalled();
    expect(apagar).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBe(negocio);
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBe(orcamento);
  });

  it('[C39] com JSON quebrado guardado, abrir deixa o texto como está', () => {
    guardar(CHAVE_ORCAMENTO, '{');
    abrir();
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBe('{');
  });
});

describe('O aparelho que não guarda (S1 AC 15)', () => {
  const quota = () => new DOMException('cheio', 'QuotaExceededError');
  const semErroNaTela = () => expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  const bloquear = (...metodos: ('getItem' | 'setItem' | 'removeItem')[]) =>
    metodos.forEach((metodo) =>
      vi.spyOn(window.localStorage, metodo).mockImplementation(() => {
        throw new Error('bloqueado');
      }),
    );

  it('[C40·S1] com o armazenamento bloqueado, a página abre, aceita o preenchimento e calcula os totais', () => {
    bloquear('getItem', 'setItem');
    abrir();
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome do cliente', 'Maria');
    fireEvent.change(descricao(1), { target: { value: 'Conserto' } });
    fireEvent.change(valorUnitario(1), { target: { value: '150' } });
    fireEvent.change(quantidade(1), { target: { value: '2' } });
    expect(campo('Nome do negócio').value).toBe('Ateliê da Ana');
    expect(totalDe('Total')).toBe('R$ 300,00');
    semErroNaTela();
  });

  it('[C40·S1] com o armazenamento cheio, a página aceita o preenchimento e calcula os totais', () => {
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw quota();
    });
    abrir();
    digitar('Nome do cliente', 'Maria');
    fireEvent.change(descricao(1), { target: { value: 'Conserto' } });
    fireEvent.change(valorUnitario(1), { target: { value: '99,99' } });
    clicar('Adicionar item');
    expect(descricao(2)).toHaveFocus();
    expect(campo('Nome do cliente').value).toBe('Maria');
    expect(totalDe('Total')).toBe('R$ 99,99');
    semErroNaTela();
  });

  it('[C40·S1] com o armazenamento bloqueado, "Novo orçamento" e "Apagar tudo deste aparelho" também não quebram', () => {
    bloquear('getItem', 'setItem', 'removeItem');
    abrir();
    clicar('Novo orçamento');
    clicar('Apagar tudo deste aparelho');
    clicar('Sim, apagar');
    expect(screen.getByText('Pronto, apagamos tudo.')).toBeInTheDocument();
  });
});

describe('Cada chave se lê sozinha (S1 AC 16)', () => {
  it('[C42] o negócio quebrado abre vazio e traz o orçamento guardado inteiro', () => {
    guardar(CHAVE_NEGOCIO, '{');
    guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA);
    abrir();
    expect(campo('Nome do negócio').value).toBe('');
    expect(campo('Nome do cliente').value).toBe('Maria José Souza');
    expect(descricao(2).value).toBe('Instalação do trilho');
    expect(campo('Orçamento nº').value).toBe('12');
    expect(totalDe('Total')).toBe('R$ 350,91');
  });

  it('[C42] o orçamento quebrado abre vazio e traz o negócio guardado, recolhido', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    guardar(CHAVE_ORCAMENTO, '{');
    abrir();
    expect(screen.getByText('Ateliê da Ana')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nome do negócio')).not.toBeInTheDocument();
    expect(campo('Nome do cliente').value).toBe('');
    expect(campo('Orçamento nº').value).toBe('1');
    expect(totalDe('Total')).toBe('R$ 0,00');
  });

  it('[C41] a página abre com os padrões no lugar do que não serve, sem erro na tela', () => {
    guardar(CHAVE_ORCAMENTO, '{"itens":"x","validadeDias":15}');
    abrir();
    expect(screen.getAllByLabelText('Descrição')).toHaveLength(1);
    expect(descricao(1).value).toBe('');
    expect(quantidade(1).value).toBe('1');
    expect(screen.getByRole('radio', { name: '15 dias' })).toBeChecked();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('[C41] o desconto de tipo desconhecido abre em R$ de 0', () => {
    guardar(CHAVE_ORCAMENTO, '{"desconto":{"tipo":"outro","valor":5}}');
    abrir();
    expect(screen.getByRole('radio', { name: 'R$' })).toBeChecked();
    expect(campo('Desconto (opcional)').value).toBe('0');
    expect(totalDe('Desconto')).toBeNull();
  });

  it('[C41] o valor raiz que não é objeto abre a página vazia', () => {
    for (const bruto of ['null', '5', '[]']) {
      window.localStorage.clear();
      guardar(CHAVE_ORCAMENTO, bruto);
      guardar(CHAVE_NEGOCIO, bruto);
      const { unmount } = abrir();
      expect(campo('Nome do negócio').value).toBe('');
      expect(campo('Orçamento nº').value).toBe('1');
      expect(campo('Data').value).toBe(HOJE_ISO);
      unmount();
    }
  });
});

describe('"Novo orçamento" (S1 AC 17)', () => {
  const guardado12 = {
    ...ORCAMENTO_DA_MARIA,
    emissao: '2026-12-01',
    validadeDias: 30,
    formas: ['credito'],
    observacoes: 'Entregar na portaria',
    cliente: { nome: 'Maria José Souza', telefone: '11912345678', documento: '12345678909', endereco: 'Rua B, 2' },
  };

  it('[C43] limpa o que é deste orçamento, mantém negócio, formas e validade, e passa para o número seguinte', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    guardar(CHAVE_ORCAMENTO, guardado12);
    abrir();
    clicar('Novo orçamento');

    expect(campo('Nome do cliente').value).toBe('');
    expect(campo('WhatsApp do cliente (opcional)').value).toBe('');
    expect(campo('CPF ou CNPJ do cliente (opcional)').value).toBe('');
    expect(campo('Endereço do cliente (opcional)').value).toBe('');
    expect(screen.getAllByLabelText('Descrição')).toHaveLength(1);
    expect(descricao(1).value).toBe('');
    expect(quantidade(1).value).toBe('1');
    expect(screen.getByRole('radio', { name: 'R$' })).toBeChecked();
    expect(campo('Desconto (opcional)').value).toBe('0');
    expect(campo('Condições de pagamento (opcional)').value).toBe('');
    expect(campo('Prazo de entrega (opcional)').value).toBe('');
    expect(campo('Observações (opcional)').value).toBe('');
    expect(campo('Data').value).toBe(HOJE_ISO);
    expect(campo('Orçamento nº').value).toBe('13');
    expect(screen.getByRole('radio', { name: '30 dias' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Cartão de crédito' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Pix' })).not.toBeChecked();
    expect(screen.getByText('Ateliê da Ana')).toBeInTheDocument();

    expect(guardado(CHAVE_ORCAMENTO)).toEqual({
      numero: 13,
      proximoNumero: 14,
      emissao: HOJE_ISO,
      validadeDias: 30,
      cliente: { nome: '', telefone: '', documento: '', endereco: '' },
      itens: [{ descricao: '', quantidade: 1, valorCentavos: 0 }],
      desconto: { tipo: 'reais', valor: 0 },
      formas: ['credito'],
      condicoes: '',
      prazo: '',
      observacoes: '',
    });
    expect(guardado(CHAVE_NEGOCIO)).toEqual(NEGOCIO_DA_ANA);
  });

  it('[C43] com o número trocado à mão para 40, o novo é 41 e o próximo é 42', () => {
    guardar(CHAVE_ORCAMENTO, guardado12);
    abrir();
    digitar('Orçamento nº', '40');
    clicar('Novo orçamento');
    expect(campo('Orçamento nº').value).toBe('41');
    expect(guardado(CHAVE_ORCAMENTO)).toMatchObject({ numero: 41, proximoNumero: 42 });
  });

  it('[C43] grava as duas chaves, mesmo na primeira visita', () => {
    abrir();
    clicar('Novo orçamento');
    expect(guardado(CHAVE_ORCAMENTO)).toMatchObject({ numero: 2, proximoNumero: 3, emissao: HOJE_ISO });
    expect(guardado(CHAVE_NEGOCIO)).toMatchObject({ nome: '', logo: null });
  });

  it('[C43] não passa de 999999', () => {
    guardar(CHAVE_ORCAMENTO, { ...guardado12, numero: 999999, proximoNumero: 999999 });
    abrir();
    clicar('Novo orçamento');
    expect(guardado(CHAVE_ORCAMENTO)).toMatchObject({ numero: 999999, proximoNumero: 999999 });
  });
});
