import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  campo,
  CHAVE_NEGOCIO,
  clicar,
  digitar,
  fixarHoje,
  guardado,
  guardar,
  NEGOCIO_DA_ANA,
} from '@/test/orcamento';
import { canvasQueAnota, quadroDaAssinatura, traco } from '@/test/quadro';
import { abrir, CHAVE_RECIBO, porExtenso, RECIBO_DO_EXEMPLO } from '@/test/recibo';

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

type Mudanca = [string, () => void, Record<string, unknown>];

const pagador = (parte: Record<string, string>) => ({ pagador: { ...RECIBO_DO_EXEMPLO.pagador, ...parte } });

describe('recibo: cada campo mudado é gravado em tools-recibo:v1 (S1 AC 9)', () => {
  const MUDANCAS: Mudanca[] = [
    ['numero', () => digitar('Recibo nº', '40'), { numero: 40, proximoNumero: 41 }],
    ['data', () => digitar('Data do pagamento', '2026-12-01'), { data: '2026-12-01' }],
    ['pagador.nome', () => digitar('Nome de quem pagou', 'João da Silva'), pagador({ nome: 'João da Silva' })],
    ['pagador.telefone', () => digitar('WhatsApp de quem pagou (opcional)', '(21) 98888-7777'), pagador({ telefone: '21988887777' })],
    ['pagador.documento', () => digitar('CPF ou CNPJ de quem pagou (opcional)', '12.345.678/0001-90'), pagador({ documento: '12345678000190' })],
    ['pagador.endereco', () => digitar('Endereço de quem pagou (opcional)', 'Rua B, 2'), pagador({ endereco: 'Rua B, 2' })],
    ['valorCentavos', () => digitar('Valor recebido', '100'), { valorCentavos: 10000 }],
    ['referente', () => digitar('Referente a', 'Conserto da geladeira'), { referente: 'Conserto da geladeira' }],
    ['forma', () => fireEvent.click(screen.getByRole('radio', { name: 'Dinheiro' })), { forma: 'dinheiro' }],
    ['cidade', () => digitar('Cidade (opcional)', 'Campinas - SP'), { cidade: 'Campinas - SP' }],
    ['observacoes', () => digitar('Observações (opcional)', 'Pago em duas vezes'), { observacoes: 'Pago em duas vezes' }],
    ['assinante', () => digitar('Nome de quem assina (opcional)', 'Ana'), { assinante: 'Ana' }],
  ];

  it('[C32] a tabela tem os 12 campos', () => {
    expect(MUDANCAS).toHaveLength(12);
  });

  it.each(MUDANCAS)('[C32] mudar %s grava o campo certo e deixa os outros como estavam', (_campo, mudar, esperado) => {
    guardar(CHAVE_RECIBO, RECIBO_DO_EXEMPLO);
    abrir();
    mudar();
    expect(guardado(CHAVE_RECIBO)).toEqual({ ...RECIBO_DO_EXEMPLO, ...esperado });
    expect(guardado(CHAVE_NEGOCIO)).toBeNull();
  });
});

describe('recibo: cada campo do negócio mudado é gravado em tools-negocio:v1 (S1 AC 9)', () => {
  const MUDANCAS: Mudanca[] = [
    ['nome', () => digitar('Nome do negócio', 'Ateliê da Bia'), { nome: 'Ateliê da Bia' }],
    ['documento', () => digitar('CPF ou CNPJ (opcional)', '123.456.789-09'), { documento: '12345678909' }],
    ['telefone', () => digitar('WhatsApp (opcional)', '(21) 98888-7777'), { telefone: '21988887777' }],
    ['email', () => digitar('E-mail (opcional)', 'bia@ateliedabia.com.br'), { email: 'bia@ateliedabia.com.br' }],
    ['endereco', () => digitar('Endereço (opcional)', 'Rua C, 3'), { endereco: 'Rua C, 3' }],
    ['pix', () => digitar('Chave Pix (opcional)', '11999990000'), { pix: '11999990000' }],
    ['logo', () => clicar('Tirar logo'), { logo: null }],
  ];

  it('[C33] a tabela tem os 7 campos', () => {
    expect(MUDANCAS).toHaveLength(7);
  });

  it.each(MUDANCAS)('[C33] mudar %s grava o campo certo e deixa os outros como estavam', (_campo, mudar, esperado) => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    abrir();
    clicar('Editar');
    mudar();
    expect(guardado(CHAVE_NEGOCIO)).toEqual({ ...NEGOCIO_DA_ANA, ...esperado });
  });

  it('[C33] tools-recibo:v1 não leva nenhum dado do negócio', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    abrir();
    clicar('Editar');
    digitar('Nome do negócio', 'Ateliê da Bia');
    digitar('Nome de quem pagou', 'Maria');
    const texto = window.localStorage.getItem(CHAVE_RECIBO) as string;
    expect(texto).not.toContain('Ateliê');
    expect(texto).not.toContain('12345678000190');
    expect(texto).not.toContain('logo');
    expect(guardado(CHAVE_NEGOCIO).nome).toBe('Ateliê da Bia');
  });
});

describe('recibo: a forma do que fica no aparelho (door 2)', () => {
  it('[C34] depois do preenchimento do exemplo o JSON tem exatamente as chaves do door 2, na ordem, com os tipos certos', () => {
    abrir();
    digitar('Recibo nº', '7');
    digitar('Data do pagamento', '2026-12-19');
    digitar('Nome de quem pagou', 'Maria José Souza');
    digitar('WhatsApp de quem pagou (opcional)', '(11) 91234-5678');
    digitar('CPF ou CNPJ de quem pagou (opcional)', '123.456.789-09');
    digitar('Valor recebido', 'R$ 350,91');
    digitar('Referente a', RECIBO_DO_EXEMPLO.referente);
    fireEvent.click(screen.getByRole('radio', { name: 'Boleto' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Pix' }));
    digitar('Cidade (opcional)', 'São Paulo - SP');
    digitar('Nome de quem assina (opcional)', 'Ana Paula Ribeiro');

    const texto = window.localStorage.getItem(CHAVE_RECIBO) as string;
    const recibo = JSON.parse(texto);
    expect(Object.keys(recibo)).toEqual([
      'numero',
      'proximoNumero',
      'data',
      'pagador',
      'valorCentavos',
      'referente',
      'forma',
      'cidade',
      'observacoes',
      'assinante',
    ]);
    expect(Object.keys(recibo.pagador)).toEqual(['nome', 'telefone', 'documento', 'endereco']);
    expect(recibo).toEqual(RECIBO_DO_EXEMPLO);
    expect(recibo.valorCentavos).toBe(35091);
    expect(recibo.pagador.documento).toBe('12345678909');
    expect(recibo.pagador.telefone).toBe('11912345678');
    expect(recibo.forma).toBe('pix');
    expect(recibo.data).toBe('2026-12-19');
  });

  it.each([
    ['Pix', 'pix'],
    ['Dinheiro', 'dinheiro'],
    ['Cartão de crédito', 'credito'],
    ['Cartão de débito', 'debito'],
    ['Boleto', 'boleto'],
    ['Transferência', 'transferencia'],
  ])('[C34] a forma "%s" é guardada com o id "%s"', (rotulo, id) => {
    abrir();
    fireEvent.click(screen.getByRole('radio', { name: rotulo === 'Pix' ? 'Boleto' : 'Pix' }));
    fireEvent.click(screen.getByRole('radio', { name: rotulo }));
    expect(guardado(CHAVE_RECIBO).forma).toBe(id);
  });

  it('[C35] trocar "Recibo nº" para 40 grava numero 40 e proximoNumero 41', () => {
    abrir();
    digitar('Recibo nº', '40');
    expect(guardado(CHAVE_RECIBO)).toMatchObject({ numero: 40, proximoNumero: 41 });
  });

  it.each([
    ['7', 7, 8],
    ['123456', 123456, 123457],
    ['999999', 999999, 999999],
  ])('[C35] o número %s deixa o proximoNumero em %i', (texto, numero, proximo) => {
    abrir();
    digitar('Recibo nº', texto);
    expect(guardado(CHAVE_RECIBO)).toMatchObject({ numero, proximoNumero: proximo });
  });

  it('[C35] o proximoNumero guardado nunca fica abaixo do número + 1, também ao digitar um número menor', () => {
    guardar(CHAVE_RECIBO, { ...RECIBO_DO_EXEMPLO, numero: 40, proximoNumero: 41 });
    abrir();
    digitar('Recibo nº', '5');
    expect(guardado(CHAVE_RECIBO)).toMatchObject({ numero: 5, proximoNumero: 6 });
  });

  it('[C35] apagar o número (campo vazio) não mexe no proximoNumero', () => {
    guardar(CHAVE_RECIBO, RECIBO_DO_EXEMPLO);
    abrir();
    digitar('Recibo nº', '');
    expect(guardado(CHAVE_RECIBO)).toMatchObject({ numero: 0, proximoNumero: 8 });
  });
});

describe('recibo: o que a pessoa digitou volta igual (S1 AC 9, ciclo de vida do dado)', () => {
  const TEXTOS = [
    ['Nome de quem pagou', '  José & Filhos <ltda> "Café" 😀  '],
    ['Endereço de quem pagou (opcional)', ' Av. São João, 1 – 3º andar & cia "A" <b> 🏠 '],
    ['Referente a', ' Conserto da máquina de lavar ção & "peça" <nova> 🔧 '],
    ['Cidade (opcional)', ' São Paulo - SP 😀 '],
    ['Observações (opcional)', ' Pago "à vista" & com desconto <5%> 💸 '],
    ['Nome de quem assina (opcional)', ' Ana Paula Ribeiro Çavaré 😀 '],
  ] as const;

  it('[C36] salvar, reabrir e salvar de novo devolve os mesmos textos e o mesmo JSON', () => {
    const primeira = abrir();
    TEXTOS.forEach(([rotulo, texto]) => digitar(rotulo, texto));
    digitar('CPF ou CNPJ de quem pagou (opcional)', '123.456.789-09');
    digitar('WhatsApp de quem pagou (opcional)', '(11) 91234-5678');
    const json1 = window.localStorage.getItem(CHAVE_RECIBO);
    primeira.unmount();

    abrir();
    TEXTOS.forEach(([rotulo, texto]) => expect(campo(rotulo).value).toBe(texto));
    expect(campo('CPF ou CNPJ de quem pagou (opcional)').value).toBe('123.456.789-09');
    expect(campo('WhatsApp de quem pagou (opcional)').value).toBe('(11) 91234-5678');

    // Salva de novo: troca um campo e devolve o que era.
    digitar('Cidade (opcional)', 'Outra');
    digitar('Cidade (opcional)', TEXTOS[3][1]);
    expect(window.localStorage.getItem(CHAVE_RECIBO)).toBe(json1);
  });
});

describe('recibo: a assinatura nunca é gravada (door 2)', () => {
  it('[C37] depois de desenhar, mudar campos e reabrir, nenhum PNG além do logo foi guardado e o quadro abre vazio', () => {
    const tinta = canvasQueAnota();
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    const gravadas = new Set<string>();
    const gravar = window.localStorage.setItem.bind(window.localStorage);
    vi.spyOn(window.localStorage, 'setItem').mockImplementation((chave, valor) => {
      gravadas.add(chave);
      gravar(chave, valor);
    });
    const primeira = abrir();
    traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);
    expect(quadroDaAssinatura()).toHaveAttribute('data-com-traco', 'true');
    digitar('Nome de quem pagou', 'Maria');
    digitar('Valor recebido', '10');
    traco(quadroDaAssinatura(), [[70, 10], [90, 40]]);
    // Nenhuma chave nova: a única gravada é a do recibo.
    expect([...gravadas]).toEqual([CHAVE_RECIBO]);

    const png = /data:image\/png/g;
    const negocio = window.localStorage.getItem(CHAVE_NEGOCIO) as string;
    const recibo = window.localStorage.getItem(CHAVE_RECIBO) as string;
    expect(recibo.match(png)).toBeNull();
    // O PNG do negócio é só o logo que já estava lá.
    expect(negocio.match(png)).toHaveLength(1);
    expect(JSON.parse(negocio).logo.dataUrl).toBe(NEGOCIO_DA_ANA.logo.dataUrl);
    expect(Object.keys(JSON.parse(recibo))).not.toContain('assinatura');
    primeira.unmount();

    abrir();
    expect(quadroDaAssinatura()).toHaveAttribute('data-com-traco', 'false');
    expect(tinta.tintaDe(quadroDaAssinatura() as HTMLCanvasElement).pontos).toEqual([]);
    expect(window.localStorage.getItem(CHAVE_RECIBO)).toBe(recibo);
  });
});

describe('recibo: abrir a página não grava nada (S1 AC 9)', () => {
  it('[C38] a primeira visita, sem mexer em nada, deixa as duas chaves ausentes', () => {
    abrir();
    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBeNull();
    expect(window.localStorage.getItem(CHAVE_RECIBO)).toBeNull();
  });

  it('[C38] com dados guardados, abrir não muda o que estava lá, byte a byte', () => {
    // Texto fora da ordem, com campo a mais e espaços: se a página regravasse, ele mudaria.
    const negocio = ` {"logo":null,"nome":"Ateliê da Ana","extra":1,"documento":"12345678000190"}`;
    const recibo = `{ "assinante":"Ana", "numero":7,"cidade":"São Paulo - SP",  "forma":"pix" }`;
    window.localStorage.setItem(CHAVE_NEGOCIO, negocio);
    window.localStorage.setItem(CHAVE_RECIBO, recibo);
    abrir();
    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBe(negocio);
    expect(window.localStorage.getItem(CHAVE_RECIBO)).toBe(recibo);
  });

  it('[C38] com dados quebrados, abrir também não os troca', () => {
    window.localStorage.setItem(CHAVE_NEGOCIO, '{');
    window.localStorage.setItem(CHAVE_RECIBO, 'null');
    abrir();
    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBe('{');
    expect(window.localStorage.getItem(CHAVE_RECIBO)).toBe('null');
  });
});

describe('recibo: o aparelho que recusa guardar (S1 AC 9)', () => {
  const preencher = () => {
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome de quem pagou', 'Maria José Souza');
    digitar('Valor recebido', '350,91');
    digitar('Referente a', 'Cortina');
    traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);
  };
  const SEM_ERRO = () => {
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Gerador de recibo' })).toBeInTheDocument();
    expect(campo('Nome de quem pagou').value).toBe('Maria José Souza');
    expect(porExtenso()).toBe('Por extenso: trezentos e cinquenta reais e noventa e um centavos');
    expect(quadroDaAssinatura()).toHaveAttribute('data-com-traco', 'true');
  };

  it('[C39] com o localStorage bloqueado (getItem e setItem lançam) a página abre e aceita o preenchimento e a assinatura', () => {
    canvasQueAnota();
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('bloqueado', 'SecurityError');
    });
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('bloqueado', 'SecurityError');
    });
    abrir();
    expect(campo('Valor recebido').value).toBe('');
    preencher();
    SEM_ERRO();
  });

  it('[C39] com o localStorage cheio (setItem lança QuotaExceededError) a página aceita o preenchimento e a assinatura', () => {
    canvasQueAnota();
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });
    abrir();
    preencher();
    SEM_ERRO();
  });
});
