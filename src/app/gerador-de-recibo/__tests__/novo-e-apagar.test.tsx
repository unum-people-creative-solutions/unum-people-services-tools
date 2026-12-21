import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  botao,
  campo,
  CHAVE_NEGOCIO,
  CHAVE_ORCAMENTO,
  CHAVE_PRECOS,
  clicar,
  digitar,
  fixarHoje,
  guardado,
  guardar,
  marcado,
  NEGOCIO_DA_ANA,
  ORCAMENTO_DA_MARIA,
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

const COM_TUDO = { ...RECIBO_DO_EXEMPLO, forma: 'boleto', pagador: { ...RECIBO_DO_EXEMPLO.pagador, endereco: 'Rua B, 2' }, observacoes: 'Pago na entrega' };

describe('recibo: "Novo recibo" (S1 AC 11)', () => {
  it('[C42] limpa quem pagou, o valor, "Referente a" e as observações, e mantém o resto e a assinatura', () => {
    const tinta = canvasQueAnota();
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    guardar(CHAVE_RECIBO, COM_TUDO);
    abrir();
    traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);
    clicar('Novo recibo');

    expect(campo('Nome de quem pagou').value).toBe('');
    expect(campo('WhatsApp de quem pagou (opcional)').value).toBe('');
    expect(campo('CPF ou CNPJ de quem pagou (opcional)').value).toBe('');
    expect(campo('Endereço de quem pagou (opcional)').value).toBe('');
    expect(campo('Valor recebido').value).toBe('');
    expect(porExtenso()).toBeNull();
    expect(campo('Referente a').value).toBe('');
    expect(campo('Observações (opcional)').value).toBe('');

    // Fica o negócio, a forma, a cidade, o nome de quem assina e a assinatura desenhada.
    expect(screen.getByText('Ateliê da Ana')).toBeInTheDocument();
    expect(marcado('radio', 'Boleto')).toBe(true);
    expect(campo('Cidade (opcional)').value).toBe('São Paulo - SP');
    expect(campo('Nome de quem assina (opcional)').value).toBe('Ana Paula Ribeiro');
    expect(quadroDaAssinatura()).toHaveAttribute('data-com-traco', 'true');
    expect(tinta.tintaDe(quadroDaAssinatura() as HTMLCanvasElement).limpou).toBe(0);

    // As duas chaves ficam gravadas.
    expect(guardado(CHAVE_NEGOCIO)).toEqual(NEGOCIO_DA_ANA);
    expect(guardado(CHAVE_RECIBO)).toMatchObject({
      pagador: { nome: '', telefone: '', documento: '', endereco: '' },
      valorCentavos: 0,
      referente: '',
      observacoes: '',
      forma: 'boleto',
      cidade: 'São Paulo - SP',
      assinante: 'Ana Paula Ribeiro',
    });
  });

  it('[C42] com o negócio nunca editado, "Novo recibo" grava as duas chaves mesmo assim', () => {
    abrir();
    clicar('Novo recibo');
    expect(guardado(CHAVE_NEGOCIO)).not.toBeNull();
    expect(guardado(CHAVE_RECIBO)).not.toBeNull();
  });

  it('[C43] põe a data de hoje e o número em proximoNumero, e soma 1: 7 e 8 viram 8 e 9, com a data de 01/12 virando 19/12', () => {
    guardar(CHAVE_RECIBO, { ...RECIBO_DO_EXEMPLO, data: '2026-12-01' });
    abrir();
    expect(campo('Data do pagamento').value).toBe('2026-12-01');
    clicar('Novo recibo');
    expect(campo('Recibo nº').value).toBe('8');
    expect(campo('Data do pagamento').value).toBe('2026-12-19');
    expect(guardado(CHAVE_RECIBO)).toMatchObject({ numero: 8, proximoNumero: 9, data: '2026-12-19' });
  });

  it('[C43] o número trocado à mão para 40 vira 41 e o próximo 42', () => {
    guardar(CHAVE_RECIBO, RECIBO_DO_EXEMPLO);
    abrir();
    digitar('Recibo nº', '40');
    clicar('Novo recibo');
    expect(campo('Recibo nº').value).toBe('41');
    expect(guardado(CHAVE_RECIBO)).toMatchObject({ numero: 41, proximoNumero: 42 });
  });
});

describe('recibo: "Apagar tudo deste aparelho" (S1 AC 12)', () => {
  const PERGUNTA = 'Apagar os dados do seu negócio e o recibo deste aparelho? O gerador de orçamento também usa os dados do negócio.';
  const preparar = () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    guardar(CHAVE_RECIBO, COM_TUDO);
    guardar(CHAVE_ORCAMENTO, ORCAMENTO_DA_MARIA);
    guardar(CHAVE_PRECOS, '{"servicos":[1,2]}');
  };

  it('[C44] abre a pergunta com "Sim, apagar" e "Cancelar" e não apaga nada antes da resposta', () => {
    preparar();
    abrir();
    expect(screen.queryByText(PERGUNTA)).not.toBeInTheDocument();
    clicar('Apagar tudo deste aparelho');
    expect(screen.getByText(PERGUNTA)).toBeInTheDocument();
    expect(botao('Sim, apagar')).toBeInTheDocument();
    expect(botao('Cancelar')).toBeInTheDocument();
    expect(guardado(CHAVE_NEGOCIO)).toEqual(NEGOCIO_DA_ANA);
    expect(guardado(CHAVE_RECIBO)).toEqual(COM_TUDO);
  });

  it('[C45] "Cancelar" fecha a pergunta sem apagar nada: chaves, campos e assinatura ficam como estavam', () => {
    canvasQueAnota();
    preparar();
    abrir();
    traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);
    clicar('Apagar tudo deste aparelho');
    clicar('Cancelar');
    expect(screen.queryByText(PERGUNTA)).not.toBeInTheDocument();
    expect(screen.queryByText('Pronto, apagamos tudo.')).not.toBeInTheDocument();
    expect(guardado(CHAVE_NEGOCIO)).toEqual(NEGOCIO_DA_ANA);
    expect(guardado(CHAVE_RECIBO)).toEqual(COM_TUDO);
    expect(campo('Nome de quem pagou').value).toBe('Maria José Souza');
    expect(quadroDaAssinatura()).toHaveAttribute('data-com-traco', 'true');
  });

  it('[C46] "Sim, apagar" remove as duas chaves, apaga a assinatura, volta ao estado da primeira visita e avisa', () => {
    canvasQueAnota();
    preparar();
    abrir();
    traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);
    clicar('Apagar tudo deste aparelho');
    clicar('Sim, apagar');

    expect(window.localStorage.getItem(CHAVE_NEGOCIO)).toBeNull();
    expect(window.localStorage.getItem(CHAVE_RECIBO)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Pronto, apagamos tudo.');
    expect(screen.queryByText(PERGUNTA)).not.toBeInTheDocument();

    // A página como na primeira visita (C2).
    expect(campo('Nome do negócio').value).toBe('');
    expect(screen.queryByAltText('Logo do negócio')).not.toBeInTheDocument();
    expect(botao('Escolher logo (opcional)')).toBeInTheDocument();
    expect(campo('Nome de quem pagou').value).toBe('');
    expect(campo('Valor recebido').value).toBe('');
    expect(porExtenso()).toBeNull();
    ['Referente a', 'Cidade (opcional)', 'Observações (opcional)', 'Nome de quem assina (opcional)'].forEach((rotulo) =>
      expect(campo(rotulo).value).toBe(''),
    );
    expect(marcado('radio', 'Pix')).toBe(true);
    expect(marcado('radio', 'Boleto')).toBe(false);
    expect(campo('Recibo nº').value).toBe('1');
    expect(campo('Data do pagamento').value).toBe('2026-12-19');
    expect(quadroDaAssinatura()).toHaveAttribute('data-com-traco', 'false');
  });

  it('[C46] depois de apagar, o aparelho segue sem as chaves até a pessoa mexer em algo', () => {
    preparar();
    abrir();
    clicar('Apagar tudo deste aparelho');
    clicar('Sim, apagar');
    expect(window.localStorage.getItem(CHAVE_RECIBO)).toBeNull();
    digitar('Nome de quem pagou', 'Joana');
    expect(guardado(CHAVE_RECIBO)).toMatchObject({ numero: 1, proximoNumero: 2, pagador: { nome: 'Joana' } });
  });

  it('[C47] não toca em tools-orcamento:v1 nem em pricing_data: o texto guardado de cada um fica igual', () => {
    preparar();
    const orcamento = window.localStorage.getItem(CHAVE_ORCAMENTO);
    const precos = window.localStorage.getItem(CHAVE_PRECOS);
    abrir();
    clicar('Apagar tudo deste aparelho');
    clicar('Sim, apagar');
    expect(window.localStorage.getItem(CHAVE_ORCAMENTO)).toBe(orcamento);
    expect(window.localStorage.getItem(CHAVE_PRECOS)).toBe(precos);
  });
});

describe('recibo: cada chave se lê sozinha (S1 AC 10)', () => {
  it('[C41] tools-negocio:v1 quebrado abre o negócio vazio e traz o recibo guardado inteiro', () => {
    window.localStorage.setItem(CHAVE_NEGOCIO, '{');
    guardar(CHAVE_RECIBO, RECIBO_DO_EXEMPLO);
    abrir();
    expect(campo('Nome do negócio').value).toBe('');
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    expect(campo('Nome de quem pagou').value).toBe('Maria José Souza');
    expect(campo('Valor recebido').value).toBe('R$ 350,91');
    expect(campo('Recibo nº').value).toBe('7');
    expect(campo('Nome de quem assina (opcional)').value).toBe('Ana Paula Ribeiro');
  });

  it('[C41] tools-recibo:v1 quebrado abre o recibo vazio e traz o negócio guardado, recolhido', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    window.localStorage.setItem(CHAVE_RECIBO, '{');
    abrir();
    expect(screen.getByText('Ateliê da Ana')).toBeInTheDocument();
    expect(botao('Editar')).toBeInTheDocument();
    expect(campo('Nome de quem pagou').value).toBe('');
    expect(campo('Valor recebido').value).toBe('');
    expect(campo('Recibo nº').value).toBe('1');
  });
});

describe('recibo: a leitura tolerante na tela (S1 AC 10)', () => {
  const CASOS = [
    '{"valorCentavos":"x","forma":"pix"}',
    '{"forma":"cheque","numero":-3}',
    '{',
    'null',
    '5',
    '[]',
    '{"pagador":"Maria"}',
    '{"pagador":{"nome":5}}',
    '{"forma":7}',
    '{"valorCentavos":1.5}',
    '{"valorCentavos":-1}',
    '{"valorCentavos":1000000000}',
    '{"numero":0,"proximoNumero":"a"}',
    '{"data":"ontem"}',
    '{"referente":"' + 'x'.repeat(250) + '"}',
    '{"assinante":42,"cidade":false}',
  ];

  it.each(CASOS)('[C40] abre sem erro na tela com %s', (texto) => {
    window.localStorage.setItem(CHAVE_RECIBO, texto);
    abrir();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Gerador de recibo' })).toBeInTheDocument();
    expect(marcado('radio', 'Pix')).toBe(true);
    expect(campo('Data do pagamento').value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('[C40] "valorCentavos":"x" abre com o valor vazio e "Pix"; "forma":"cheque","numero":-3 abre com "Pix" e nº 1', () => {
    window.localStorage.setItem(CHAVE_RECIBO, '{"valorCentavos":"x","forma":"pix"}');
    const primeira = abrir();
    expect(campo('Valor recebido').value).toBe('');
    expect(marcado('radio', 'Pix')).toBe(true);
    primeira.unmount();
    window.localStorage.setItem(CHAVE_RECIBO, '{"forma":"cheque","numero":-3}');
    abrir();
    expect(marcado('radio', 'Pix')).toBe(true);
    expect(campo('Recibo nº').value).toBe('1');
  });

  it('[C40] "referente" de 250 caracteres abre com 200 na tela', () => {
    window.localStorage.setItem(CHAVE_RECIBO, JSON.stringify({ referente: 'x'.repeat(250) }));
    abrir();
    expect(campo('Referente a').value).toHaveLength(200);
  });

  it('[C40] com o número guardado quebrado, "Novo recibo" abre o recibo nº 2 sem erro', () => {
    window.localStorage.setItem(CHAVE_RECIBO, '{"numero":"x"}');
    abrir();
    clicar('Novo recibo');
    expect(campo('Recibo nº').value).toBe('2');
  });
});
