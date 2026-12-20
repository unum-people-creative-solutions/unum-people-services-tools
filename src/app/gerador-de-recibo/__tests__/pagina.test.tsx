import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  botao,
  campo,
  CHAVE_NEGOCIO,
  clicar,
  digitar,
  fixarHoje,
  guardado,
  guardar,
  marcado,
  NEGOCIO_DA_ANA,
} from '@/test/orcamento';
import { quadroDaAssinatura } from '@/test/quadro';
import { abrir, bloco, CHAVE_RECIBO } from '@/test/recibo';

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

const FORMAS = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Boleto', 'Transferência'];

describe('recibo: a página aberta pela primeira vez (S1 AC 1 e AC 4)', () => {
  it('[C1] traz o título, a frase, o link para as ferramentas e os 4 blocos numerados, o primeiro com a ajuda', () => {
    abrir();
    expect(screen.getByRole('heading', { level: 1, name: 'Gerador de recibo' })).toBeInTheDocument();
    expect(
      screen.getByText('Faça o recibo com o valor por extenso e mande em PDF pelo WhatsApp. Grátis, sem cadastro e sem anúncio.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Todas as ferramentas/ })).toHaveAttribute('href', '/');

    const titulos = ['Seu negócio', 'Quem pagou', 'O pagamento', 'Assinatura'];
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).slice(0, 4)).toEqual(titulos);
    titulos.forEach((titulo, i) => expect(within(bloco(titulo)).getByText(String(i + 1))).toBeInTheDocument());
    expect(within(bloco('Seu negócio')).getByText('Fica guardado neste aparelho para os próximos recibos.')).toBeInTheDocument();
  });

  it('[C2] os campos vêm vazios, só "Pix" marcada, nº 1, a data de hoje, o quadro sem traço e sem a linha do atalho', () => {
    abrir();
    expect(campo('Valor recebido').value).toBe('');
    expect(screen.queryByText(/^Por extenso:/)).not.toBeInTheDocument();
    ['Referente a', 'Cidade (opcional)', 'Observações (opcional)', 'Nome de quem assina (opcional)'].forEach((rotulo) =>
      expect(campo(rotulo).value).toBe(''),
    );
    FORMAS.forEach((forma) => expect(marcado('radio', forma)).toBe(forma === 'Pix'));
    expect(campo('Recibo nº').value).toBe('1');
    expect(campo('Data do pagamento').value).toBe('2026-12-19');
    expect(quadroDaAssinatura()).toHaveAttribute('data-com-traco', 'false');
    expect(screen.queryByText(/Usar o último orçamento/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usar' })).not.toBeInTheDocument();
  });
});

describe('recibo: o bloco "Seu negócio" (S1 AC 1)', () => {
  it('[C5] sem nada guardado tem os 6 campos, achados por rótulo, e o botão de logo', () => {
    abrir();
    const dentro = within(bloco('Seu negócio'));
    ['Nome do negócio', 'CPF ou CNPJ (opcional)', 'WhatsApp (opcional)', 'E-mail (opcional)', 'Endereço (opcional)', 'Chave Pix (opcional)'].forEach(
      (rotulo) => expect(dentro.getByLabelText(rotulo)).toBeInTheDocument(),
    );
    expect(dentro.getByRole('button', { name: 'Escolher logo (opcional)' })).toBeInTheDocument();
  });

  it('[C6] com o negócio guardado abre recolhido: logo, nome, WhatsApp formatado e "Editar", sem os campos', () => {
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    abrir();
    const dentro = within(bloco('Seu negócio'));
    expect(dentro.getByAltText('Logo do negócio')).toHaveAttribute('src', NEGOCIO_DA_ANA.logo.dataUrl);
    expect(dentro.getByText('Ateliê da Ana')).toBeInTheDocument();
    expect(dentro.getByText('(11) 98765-4321')).toBeInTheDocument();
    expect(dentro.queryByLabelText('Nome do negócio')).not.toBeInTheDocument();
    clicar('Editar');
    expect(campo('Nome do negócio').value).toBe('Ateliê da Ana');
    expect(campo('WhatsApp (opcional)').value).toBe('(11) 98765-4321');
  });

  it('[C6] sem logo o resumo mostra as iniciais: "Ateliê da Ana" dá "AA"', () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, logo: null });
    abrir();
    expect(screen.queryByAltText('Logo do negócio')).not.toBeInTheDocument();
    expect(screen.getByText('AA')).toBeInTheDocument();
  });
});

describe('recibo: o bloco "Quem pagou" (S1 AC 3)', () => {
  it('[C9] nome e WhatsApp à vista, "Mais dados de quem pagou" fechado, e nenhum rótulo diz "cliente"', () => {
    abrir();
    const dentro = within(bloco('Quem pagou'));
    expect(dentro.getByLabelText('Nome de quem pagou')).toHaveAttribute('maxLength', '80');
    expect(dentro.getByLabelText('WhatsApp de quem pagou (opcional)')).toBeInTheDocument();

    const recolhivel = dentro.getByText('Mais dados de quem pagou').closest('details') as HTMLDetailsElement;
    expect(recolhivel.open).toBe(false);
    fireEvent.click(dentro.getByText('Mais dados de quem pagou'));
    expect(recolhivel.open).toBe(true);
    expect(within(recolhivel).getByLabelText('CPF ou CNPJ de quem pagou (opcional)')).toBeInTheDocument();
    expect(within(recolhivel).getByLabelText('Endereço de quem pagou (opcional)')).toHaveAttribute('maxLength', '150');

    expect(dentro.queryByText(/cliente/i)).not.toBeInTheDocument();
    expect(dentro.queryByLabelText(/cliente/i)).not.toBeInTheDocument();
  });
});

describe('recibo: o bloco "O pagamento" (S1 AC 4)', () => {
  const antes = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  it('[C10] tem, nesta ordem, valor, a linha "Por extenso:", Referente a, forma, nº e data lado a lado, cidade e observações', () => {
    abrir();
    digitar('Valor recebido', '350,91');
    const dentro = within(bloco('O pagamento'));
    const ordem = [
      dentro.getByLabelText('Valor recebido'),
      dentro.getByText(/^Por extenso:/),
      dentro.getByLabelText('Referente a'),
      dentro.getByRole('group', { name: 'Forma de pagamento' }),
      dentro.getByLabelText('Recibo nº'),
      dentro.getByLabelText('Data do pagamento'),
      dentro.getByLabelText('Cidade (opcional)'),
      dentro.getByLabelText('Observações (opcional)'),
    ];
    ordem.slice(1).forEach((el, i) => expect(antes(ordem[i], el)).toBe(true));

    // Recibo nº e Data do pagamento dividem a mesma linha: o pai comum não traz nenhum outro campo.
    const linha = campo('Recibo nº').closest('.grid') as HTMLElement;
    expect(linha).toContainElement(campo('Data do pagamento'));
    expect(linha).not.toContainElement(dentro.getByLabelText('Cidade (opcional)'));
    expect(linha).not.toContainElement(dentro.getByLabelText('Referente a'));
  });

  it('[C13] "Referente a" tem o limite 200 e o exemplo, e "Cidade (opcional)" o limite 60 e o exemplo', () => {
    abrir();
    expect(campo('Referente a')).toHaveAttribute('maxLength', '200');
    expect(campo('Referente a')).toHaveAttribute('placeholder', 'Ex.: conserto da geladeira');
    expect(campo('Cidade (opcional)')).toHaveAttribute('maxLength', '60');
    expect(campo('Cidade (opcional)')).toHaveAttribute('placeholder', 'Ex.: Campinas - SP');
  });

  it('[C14] a forma tem as 6 escolhas, só "Pix" marcada na primeira visita', () => {
    abrir();
    const grupo = screen.getByRole('group', { name: 'Forma de pagamento' });
    expect(within(grupo).getAllByRole('radio').map((r) => r.closest('label')?.textContent)).toEqual(FORMAS);
    FORMAS.forEach((forma) => expect(marcado('radio', forma)).toBe(forma === 'Pix'));
  });

  it.each(FORMAS.slice(1))('[C14] tocar em "%s" a marca e desmarca a anterior', (forma) => {
    abrir();
    fireEvent.click(screen.getByRole('radio', { name: forma }));
    FORMAS.forEach((outra) => expect(marcado('radio', outra)).toBe(outra === forma));
  });

  it('[C14] tocar na forma já marcada não deixa a lista sem nenhuma', () => {
    abrir();
    fireEvent.click(screen.getByRole('radio', { name: 'Boleto' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Boleto' }));
    expect(marcado('radio', 'Boleto')).toBe(true);
    expect(screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toHaveLength(1);
  });

  it('[C15] "Recibo nº" é numérico, de no máximo 6 dígitos, e descarta letras e sinais', () => {
    abrir();
    expect(campo('Recibo nº')).toHaveAttribute('maxLength', '6');
    expect(campo('Recibo nº')).toHaveAttribute('inputmode', 'numeric');
    digitar('Recibo nº', 'a1-2b3.4,5');
    expect(campo('Recibo nº').value).toBe('12345');
    digitar('Recibo nº', '1234567');
    expect(campo('Recibo nº').value).toBe('123456');
    digitar('Recibo nº', '-');
    expect(campo('Recibo nº').value).toBe('');
  });

  it('[C15] "Data do pagamento" vem com hoje (19/12/2026) e guarda o dia que a pessoa escolhe', () => {
    abrir();
    expect(campo('Data do pagamento')).toHaveAttribute('type', 'date');
    expect(campo('Data do pagamento').value).toBe('2026-12-19');
    digitar('Data do pagamento', '2026-11-30');
    expect(campo('Data do pagamento').value).toBe('2026-11-30');
    expect(guardado(CHAVE_RECIBO).data).toBe('2026-11-30');
  });
});

describe('recibo: o bloco "Assinatura" (S1 AC 7)', () => {
  it('[C25] tem o nome de quem assina com a ajuda e o quadro com "Assine aqui", "Limpar" e a ajuda do aparelho', () => {
    abrir();
    const dentro = within(bloco('Assinatura'));
    expect(dentro.getByLabelText('Nome de quem assina (opcional)')).toHaveAttribute('maxLength', '80');
    expect(dentro.getByText('Em branco, o recibo sai com o nome do negócio.')).toBeInTheDocument();
    expect(dentro.getByText('Assine com o dedo (opcional)')).toBeInTheDocument();
    expect(dentro.getByLabelText('Assine com o dedo (opcional)')).toBe(quadroDaAssinatura());
    expect(dentro.getByText('Assine aqui')).toBeInTheDocument();
    expect(document.querySelector('[data-linha-da-assinatura]')).not.toBeNull();
    expect(botao('Limpar')).toBeInTheDocument();
    expect(dentro.getByText('A assinatura não fica guardada no aparelho.')).toBeInTheDocument();
  });
});

describe('recibo: o limite de cada campo de texto (S1 AC 4 e AC 7)', () => {
  it.each([
    ['Nome do negócio', 80],
    ['E-mail (opcional)', 120],
    ['Endereço (opcional)', 150],
    ['Chave Pix (opcional)', 77],
    ['Nome de quem pagou', 80],
    ['Endereço de quem pagou (opcional)', 150],
    ['Referente a', 200],
    ['Cidade (opcional)', 60],
    ['Observações (opcional)', 300],
    ['Nome de quem assina (opcional)', 80],
  ])('[C16] "%s" tem o maxLength %i', (rotulo, limite) => {
    abrir();
    expect(campo(rotulo)).toHaveAttribute('maxLength', String(limite));
  });
});

describe('recibo: os campos de texto livre mostram a frase inteira e não aceitam quebra de linha (S1 AC 4)', () => {
  const FRASE = 'Rua das Flores, 120 - Vila Mariana, São Paulo - SP, perto da praça';
  const CAMPOS = [
    ['Nome do negócio', CHAVE_NEGOCIO, (d: Guardado) => d.nome],
    ['E-mail (opcional)', CHAVE_NEGOCIO, (d: Guardado) => d.email],
    ['Endereço (opcional)', CHAVE_NEGOCIO, (d: Guardado) => d.endereco],
    ['Chave Pix (opcional)', CHAVE_NEGOCIO, (d: Guardado) => d.pix],
    ['Nome de quem pagou', CHAVE_RECIBO, (d: Guardado) => d.pagador.nome],
    ['Endereço de quem pagou (opcional)', CHAVE_RECIBO, (d: Guardado) => d.pagador.endereco],
    ['Referente a', CHAVE_RECIBO, (d: Guardado) => d.referente],
    ['Cidade (opcional)', CHAVE_RECIBO, (d: Guardado) => d.cidade],
    ['Nome de quem assina (opcional)', CHAVE_RECIBO, (d: Guardado) => d.assinante],
  ] as const;
  type Guardado = Record<string, string> & { pagador: Record<string, string> };

  it.each(CAMPOS)('[C17] "%s" é de várias linhas e guarda a frase inteira', (rotulo, chave, ler) => {
    abrir();
    digitar(rotulo, FRASE);
    expect(campo(rotulo)).toBeInstanceOf(HTMLTextAreaElement);
    expect(campo(rotulo)).toHaveValue(FRASE);
    expect(ler(guardado(chave))).toBe(FRASE);
  });

  it.each(CAMPOS)('[C17] "%s": Enter não quebra a linha e as outras teclas seguem livres', (rotulo) => {
    abrir();
    digitar(rotulo, 'Cortina');
    expect(fireEvent.keyDown(campo(rotulo), { key: 'Enter' })).toBe(false);
    expect(campo(rotulo)).toHaveValue('Cortina');
    expect(fireEvent.keyDown(campo(rotulo), { key: 'a' })).toBe(true);
    expect(fireEvent.keyDown(campo(rotulo), { key: 'Backspace' })).toBe(true);
  });

  it.each(CAMPOS)('[C17] "%s": o texto colado com quebra de linha vira um espaço, sem \\r nem \\n guardados', (rotulo, chave, ler) => {
    abrir();
    for (const colado of ['a\nb', 'a\r\nb', 'a\n\n\nb']) {
      digitar(rotulo, colado);
      expect(campo(rotulo)).toHaveValue('a b');
      expect(ler(guardado(chave))).toBe('a b');
      expect(ler(guardado(chave))).not.toMatch(/[\r\n]/);
      digitar(rotulo, '');
    }
  });

  it('[C17] "Observações (opcional)" é de várias linhas e aceita o Enter', () => {
    abrir();
    digitar('Observações (opcional)', 'a\nb');
    expect(campo('Observações (opcional)')).toBeInstanceOf(HTMLTextAreaElement);
    expect(fireEvent.keyDown(campo('Observações (opcional)'), { key: 'Enter' })).toBe(true);
    expect(campo('Observações (opcional)')).toHaveValue('a\nb');
    expect(guardado(CHAVE_RECIBO).observacoes).toBe('a\nb');
  });
});
