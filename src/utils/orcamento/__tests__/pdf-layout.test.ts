import { beforeAll, describe, expect, it } from 'vitest';
import { montarPaginas, type Elemento, type Medidor, type Pagina } from '@/utils/documentos/layout';
import { NEGOCIO_PADRAO, type Negocio } from '@/utils/documentos/negocio';
import type { Item } from '@/utils/documentos/partes';
import { orcamentoPadrao, type Orcamento } from '@/utils/orcamento/armazenamento';
import { documentoDoOrcamento } from '@/utils/orcamento/documento';
import { acharTexto, caixaDoTexto, linhas, medidorDaHelvetica, textosDa } from '@/test/pdf';

// A4 em pé com margens de 40 pt (door 4).
const LARGURA = 595.28;
const ALTURA = 841.89;
const MARGEM = 40;
const FOLGA = 0.01;

const ANA: Negocio = {
  nome: 'Ateliê da Ana',
  documento: '12345678000190',
  telefone: '11987654321',
  email: 'ana@ateliedaana.com.br',
  endereco: 'Rua das Flores, 120 - Vila Mariana, São Paulo - SP',
  pix: 'ana@ateliedaana.com.br',
  logo: null,
};
const MARIA: Orcamento = {
  ...orcamentoPadrao('2026-12-19'),
  numero: 12,
  proximoNumero: 13,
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
const LOGO = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', largura: 200, altura: 60 };
const CABECALHO_DA_TABELA = 'Descrição Qtd. Valor unit. Total';
const FRASE_FINAL = 'Para aprovar, responda a mensagem ou fale com Ateliê da Ana.';

let medir: Medidor;
beforeAll(async () => {
  medir = await medidorDaHelvetica();
});

const paginas = (negocio: Negocio = ANA, orcamento: Orcamento = MARIA) => montarPaginas(documentoDoOrcamento(negocio, orcamento), medir);
const primeira = (negocio?: Negocio, orcamento?: Orcamento) => paginas(negocio, orcamento)[0];
const todosOsTextos = (pagina: Pagina) => textosDa(pagina).map((t) => t.texto).join('\n');

/** 50 itens com descrição de 200 caracteres: a do item k só tem a palavra `kNN`, para achar cada pedaço. */
const cinquentaItens = (): Item[] =>
  Array.from({ length: 50 }, (_, i) => {
    const palavra = `k${String(i + 1).padStart(2, '0')}`;
    return { descricao: Array(50).fill(palavra).join(' ').padEnd(200, 'x'), quantidade: 1, valorCentavos: 100 * (i + 1) };
  });

/** Os textos de uma página que estão dentro das margens, e os que não estão. */
function foraDasMargens(pagina: Pagina): Elemento[] {
  const dentro = (x: number, y: number) =>
    x >= MARGEM - FOLGA && x <= LARGURA - MARGEM + FOLGA && y >= MARGEM - FOLGA && y <= ALTURA - MARGEM + FOLGA;
  return pagina.elementos.filter((e) => {
    if (e.tipo === 'texto') {
      const c = caixaDoTexto(e);
      return !(dentro(c.esquerda, c.topo) && dentro(c.direita, c.base));
    }
    if (e.tipo === 'linha') return !(dentro(e.x1, e.y1) && dentro(e.x2, e.y2));
    return !(dentro(e.x, e.y) && dentro(e.x + e.largura, e.y + e.altura));
  });
}

describe('orcamento: o layout do PDF (door 4)', () => {
  it('[C56] o exemplo de 1 item tem todo texto, linha e imagem dentro das margens de 40 pt', () => {
    const umItem = { ...MARIA, itens: [MARIA.itens[0]] };
    const todas = paginas({ ...ANA, logo: LOGO }, umItem);
    expect(todas).toHaveLength(1);
    expect(todas[0].elementos.some((e) => e.tipo === 'imagem')).toBe(true);
    expect(todas[0].elementos.some((e) => e.tipo === 'linha')).toBe(true);
    expect(foraDasMargens(todas[0])).toEqual([]);
  });

  it('[C56] o exemplo de 50 itens com descrição de 200 caracteres tem tudo dentro das margens em cada página', () => {
    const todas = paginas({ ...ANA, logo: LOGO }, { ...MARIA, itens: cinquentaItens(), observacoes: 'Uma observação.' });
    expect(todas.length).toBeGreaterThan(1);
    for (const pagina of todas) expect(foraDasMargens(pagina)).toEqual([]);
  });
});

describe('orcamento: o conteúdo do PDF (S2 AC 4)', () => {
  it('[C57] o exemplo da captura traz as linhas na ordem do door 4', () => {
    const pagina = primeira({ ...ANA, logo: LOGO });
    const ls = linhas(pagina);
    const ordem = [
      'Para: Maria José Souza',
      CABECALHO_DA_TABELA,
      'Cortina de linho sob medida, 2,80 m × 2,60 m 2 R$ 150,00 R$ 300,00',
      'Instalação do trilho 1 R$ 89,90 R$ 89,90',
      'Subtotal R$ 389,90',
      'Desconto – R$ 38,99',
      'Total R$ 350,91',
      'Pagamento: Pix, Cartão de crédito',
      'Chave Pix: ana@ateliedaana.com.br',
      'Condições: 50% na aprovação e 50% na entrega',
      'Prazo de entrega: 10 dias úteis depois da aprovação',
      FRASE_FINAL,
    ];
    const posicoes = ordem.map((linha) => ls.indexOf(linha));
    expect(posicoes.every((p) => p >= 0), JSON.stringify(ls)).toBe(true);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);

    // 1 e 2 lado a lado no topo: o negócio à esquerda, o número, a data e a validade à direita; tudo antes do "Para:".
    const nome = acharTexto(pagina, 'Ateliê da Ana');
    const para = acharTexto(pagina, 'Para: Maria José Souza');
    const logo = pagina.elementos.find((e) => e.tipo === 'imagem');
    expect(logo).toBeDefined();
    for (const texto of ['Orçamento nº 12', 'Data: 19/12/2026', 'Válido até: 03/01/2027']) {
      const t = acharTexto(pagina, texto);
      expect(t.x).toBeGreaterThan(nome.x + nome.largura);
      expect(t.y).toBeLessThan(para.y);
    }
    for (const texto of ['Ateliê da Ana', 'CNPJ 12.345.678/0001-90', 'WhatsApp (11) 98765-4321', 'ana@ateliedaana.com.br']) {
      expect(acharTexto(pagina, texto).y).toBeLessThan(para.y);
    }
    expect(acharTexto(pagina, 'Data: 19/12/2026').y).toBeLessThan(acharTexto(pagina, 'Válido até: 03/01/2027').y);
  });

  it.each<[string, Partial<Negocio>, string[], string[]]>([
    ['só o CNPJ', { documento: '12345678000190' }, ['CNPJ 12.345.678/0001-90'], ['CPF', 'WhatsApp', '@', 'Rua']],
    ['só o CPF', { documento: '12345678909' }, ['CPF 123.456.789-09'], ['CNPJ', 'WhatsApp', '@', 'Rua']],
    ['só o WhatsApp', { telefone: '11987654321' }, ['WhatsApp (11) 98765-4321'], ['CPF', 'CNPJ', '@', 'Rua']],
    ['só o e-mail', { email: 'ana@ateliedaana.com.br' }, ['ana@ateliedaana.com.br'], ['CPF', 'CNPJ', 'WhatsApp', 'Rua']],
    ['só o endereço', { endereco: 'Rua das Flores, 120' }, ['Rua das Flores, 120'], ['CPF', 'CNPJ', 'WhatsApp', '@']],
    ['nenhum', {}, [], ['CPF', 'CNPJ', 'WhatsApp', '@', 'Rua']],
  ])('[C58] o topo com %s', (_caso, parte, tem, naoTem) => {
    // Sem os dados do cliente e sem Pix, o que aparece de CPF, WhatsApp e e-mail só pode ser do negócio.
    const negocio = { ...NEGOCIO_PADRAO, nome: 'Ateliê da Ana', ...parte };
    const orcamento = { ...MARIA, cliente: { ...MARIA.cliente, telefone: '' }, formas: [] };
    const pagina = primeira(negocio, orcamento);
    const textos = textosDa(pagina).map((t) => t.texto);
    expect(textos).toContain('Ateliê da Ana');
    for (const t of tem) expect(textos).toContain(t);
    for (const t of naoTem) expect(todosOsTextos(pagina)).not.toContain(t);
  });

  it.each([
    [400, 120],
    [120, 400],
    [400, 40],
    [200, 100],
  ])('[C59] o logo de %i × %i sai com até 56 pt de altura, na proporção, dentro das margens e sem encostar no texto', (largura, altura) => {
    const pagina = primeira({ ...ANA, logo: { ...LOGO, largura, altura } });
    const imagens = pagina.elementos.filter((e): e is Extract<Elemento, { tipo: 'imagem' }> => e.tipo === 'imagem');
    expect(imagens).toHaveLength(1);
    const logo = imagens[0];
    expect(logo.altura).toBeLessThanOrEqual(56 + FOLGA);
    expect(logo.largura / logo.altura).toBeCloseTo(largura / altura, 2);
    expect(logo.x).toBeGreaterThanOrEqual(MARGEM - FOLGA);
    expect(logo.y).toBeGreaterThanOrEqual(MARGEM - FOLGA);
    expect(logo.x + logo.largura).toBeLessThanOrEqual(LARGURA - MARGEM + FOLGA);
    for (const t of textosDa(pagina)) {
      const c = caixaDoTexto(t);
      const separados =
        c.direita <= logo.x || c.esquerda >= logo.x + logo.largura || c.base <= logo.y || c.topo >= logo.y + logo.altura;
      expect(separados, `"${t.texto}" encosta no logo`).toBe(true);
    }
  });

  it('[C59] sem logo nada é desenhado no lugar dele, e o nome começa na margem', () => {
    const pagina = primeira();
    expect(pagina.elementos.filter((e) => e.tipo === 'imagem')).toEqual([]);
    expect(acharTexto(pagina, 'Ateliê da Ana').x).toBeCloseTo(MARGEM, 1);
  });

  const SEM_DADOS_DO_CLIENTE = { nome: 'Maria José Souza', telefone: '', documento: '', endereco: '' };
  /** As linhas entre o "Para:" e o cabeçalho da tabela. */
  const dadosDoCliente = (cliente: Partial<Orcamento['cliente']>) => {
    const ls = linhas(primeira({ ...NEGOCIO_PADRAO, nome: 'Ateliê da Ana' }, { ...MARIA, cliente: { ...SEM_DADOS_DO_CLIENTE, ...cliente } }));
    return ls.slice(ls.indexOf('Para: Maria José Souza') + 1, ls.indexOf(CABECALHO_DA_TABELA));
  };

  it.each<[string, Partial<Orcamento['cliente']>, string[]]>([
    ['só o WhatsApp', { telefone: '11912345678' }, ['WhatsApp (11) 91234-5678']],
    ['só o CPF', { documento: '12345678909' }, ['CPF 123.456.789-09']],
    ['só o CNPJ', { documento: '12345678000190' }, ['CNPJ 12.345.678/0001-90']],
    ['só o endereço', { endereco: 'Rua B, 2' }, ['Rua B, 2']],
    ['nenhum', {}, []],
    [
      'os três, nesta ordem',
      { telefone: '11912345678', documento: '12345678909', endereco: 'Rua B, 2' },
      ['WhatsApp (11) 91234-5678', 'CPF 123.456.789-09', 'Rua B, 2'],
    ],
  ])('[C60] "Para:" com %s', (_caso, cliente, esperado) => {
    expect(dadosDoCliente(cliente)).toEqual(esperado);
  });

  it('[C61] com desconto de 3899 sai a linha "Desconto – R$ 38,99", com o traço U+2013', () => {
    const ls = linhas(primeira());
    expect(ls).toContain('Subtotal R$ 389,90');
    expect(ls).toContain('Desconto – R$ 38,99');
    expect(ls).toContain('Total R$ 350,91');
  });

  it('[C61] com desconto 0 não sai a linha "Desconto", e "Subtotal" e "Total" saem', () => {
    const ls = linhas(primeira(ANA, { ...MARIA, desconto: { tipo: 'reais', valor: 0 } }));
    expect(ls).toContain('Subtotal R$ 389,90');
    expect(ls).toContain('Total R$ 389,90');
    expect(ls.some((l) => l.startsWith('Desconto'))).toBe(false);
  });

  it.each<[string, Orcamento['formas'], string, string[]]>([
    ['Pix e crédito com chave', ['credito', 'pix'], 'ana@ateliedaana.com.br', ['Pagamento: Pix, Cartão de crédito', 'Chave Pix: ana@ateliedaana.com.br']],
    ['Pix sem chave', ['pix'], '', ['Pagamento: Pix']],
    ['crédito com chave', ['credito'], 'ana@ateliedaana.com.br', ['Pagamento: Cartão de crédito']],
    ['nenhuma forma', [], 'ana@ateliedaana.com.br', []],
    [
      'as seis, na ordem do formulário',
      ['transferencia', 'boleto', 'debito', 'credito', 'dinheiro', 'pix'],
      '',
      ['Pagamento: Pix, Dinheiro, Cartão de crédito, Cartão de débito, Boleto, Transferência'],
    ],
  ])('[C62] %s', (_caso, formas, pix, esperado) => {
    const ls = linhas(primeira({ ...ANA, pix }, { ...MARIA, formas, condicoes: '', prazo: '' }));
    expect(ls.filter((l) => l.startsWith('Pagamento:') || l.startsWith('Chave Pix:'))).toEqual(esperado);
  });

  const blocos = (parte: Partial<Orcamento>) => {
    const ls = linhas(primeira(ANA, { ...MARIA, formas: [], condicoes: '', prazo: '', observacoes: '', ...parte }));
    return ls.slice(ls.indexOf('Total R$ 350,91') + 1, ls.indexOf(FRASE_FINAL));
  };

  it.each<[string, Partial<Orcamento>, string[]]>([
    ['só as condições', { condicoes: '50% na aprovação' }, ['Condições: 50% na aprovação']],
    ['só o prazo', { prazo: '10 dias úteis' }, ['Prazo de entrega: 10 dias úteis']],
    ['só as observações', { observacoes: 'Material incluso.' }, ['Observações: Material incluso.']],
    ['nenhum dos três', {}, []],
    ['os três só de espaços', { condicoes: '  ', prazo: ' ', observacoes: '\n ' }, []],
  ])('[C63] %s', (_caso, parte, esperado) => {
    expect(blocos(parte)).toEqual(esperado);
  });

  it('[C63] as observações de várias linhas saem com as quebras', () => {
    expect(blocos({ observacoes: 'Material incluso.\nRetirada no local.' })).toEqual([
      'Observações: Material incluso.',
      'Retirada no local.',
    ]);
  });

  it('[C64] a frase final sai uma vez, com o nome do negócio, depois do pagamento, do prazo e das observações', () => {
    const pagina = primeira(ANA, { ...MARIA, observacoes: 'Material incluso.' });
    const ls = linhas(pagina);
    expect(ls.filter((l) => l.includes('Para aprovar'))).toEqual([FRASE_FINAL]);
    const final = ls.indexOf(FRASE_FINAL);
    for (const inicio of ['Pagamento:', 'Chave Pix:', 'Condições:', 'Prazo de entrega:', 'Observações:']) {
      const i = ls.findIndex((l) => l.startsWith(inicio));
      expect(i, inicio).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(final);
    }
  });

  it.each<[string, (texto: string) => [Negocio, Orcamento], string]>([
    ['negócio', (t) => [{ ...ANA, nome: t }, MARIA], 'Ateliê  da Ana'],
    ['cliente', (t) => [ANA, { ...MARIA, cliente: { ...MARIA.cliente, nome: t } }], 'Para: Ateliê  da Ana'],
    ['descrição', (t) => [ANA, { ...MARIA, itens: [{ descricao: t, quantidade: 1, valorCentavos: 100 }] }], 'Ateliê  da Ana 1 R$ 1,00 R$ 1,00'],
    ['condições', (t) => [ANA, { ...MARIA, condicoes: t }], 'Condições: Ateliê  da Ana'],
    ['prazo', (t) => [ANA, { ...MARIA, prazo: t }], 'Prazo de entrega: Ateliê  da Ana'],
    ['observações', (t) => [ANA, { ...MARIA, observacoes: t }], 'Observações: Ateliê  da Ana'],
  ])('[C65] o emoji sai do texto do campo %s, e o resto fica', (_campo, montar, esperado) => {
    const [negocio, orcamento] = montar('Ateliê 🎉 da Ana');
    const ls = linhas(primeira(negocio, orcamento));
    expect(ls).toContain(esperado);
    expect(ls.join('\n')).not.toContain('🎉');
  });

  it('[C65] "ç", "ã", "×", "º" e "·" saem intactos', () => {
    const texto = todosOsTextos(primeira());
    for (const letra of ['ç', 'ã', '×', 'º', '·']) expect(texto, letra).toContain(letra);
    expect(texto).toContain('Orçamento nº 12');
    expect(texto).toContain('Feito grátis com Unum People Tools · tools.unumpeople.com.br');
  });
});

describe('orcamento: as páginas do PDF (S2 AC 5)', () => {
  it('[C66] 1 item dá 1 página, com "Página 1 de 1"', () => {
    const todas = paginas(ANA, { ...MARIA, itens: [MARIA.itens[0]] });
    expect(todas).toHaveLength(1);
    expect(textosDa(todas[0]).map((t) => t.texto)).toContain('Página 1 de 1');
  });

  it('[C66] 50 itens de 200 caracteres: cabeçalho em cada página, nenhum item partido, totais e fecho no fim, "Página x de y"', () => {
    const todas = paginas(ANA, { ...MARIA, itens: cinquentaItens() });
    const y = todas.length;
    expect(y).toBeGreaterThan(1);

    const paginaDoItem = new Map<string, Set<number>>();
    todas.forEach((pagina, i) => {
      const ls = linhas(pagina);
      expect(ls, `página ${i + 1}`).toContain(CABECALHO_DA_TABELA);
      const rodape = textosDa(pagina).filter((t) => /^Página \d+ de \d+$/.test(t.texto)).map((t) => t.texto);
      expect(rodape).toEqual([`Página ${i + 1} de ${y}`]);
      for (const t of textosDa(pagina)) {
        for (const palavra of t.texto.match(/k\d\d/g) ?? []) {
          paginaDoItem.set(palavra, (paginaDoItem.get(palavra) ?? new Set()).add(i));
        }
      }
    });
    expect(paginaDoItem.size).toBe(50);
    for (const [palavra, paginasDoItem] of paginaDoItem) expect(paginasDoItem.size, palavra).toBe(1);

    // O item 50 tem o valor de R$ 50,00 na mesma página dos pedaços da descrição, e os totais e o fecho vêm depois.
    const ultima = [...paginaDoItem.get('k50')!][0];
    const linhasDoItem50 = linhas(todas[ultima]).filter((l) => l.includes('k50'));
    expect(linhasDoItem50.some((l) => l.endsWith('1 R$ 50,00 R$ 50,00'))).toBe(true);
    const fim = todas.findIndex((p) => linhas(p).includes(FRASE_FINAL));
    const doTotal = todas.findIndex((p) => linhas(p).some((l) => l.startsWith('Total R$ ')));
    expect(doTotal).toBeGreaterThanOrEqual(ultima);
    expect(fim).toBeGreaterThanOrEqual(doTotal);
    if (doTotal === ultima) {
      const baseDoItem = Math.max(...textosDa(todas[ultima]).filter((t) => t.texto.includes('k50')).map((t) => t.y));
      expect(acharTexto(todas[doTotal], 'Subtotal').y).toBeGreaterThan(baseDoItem);
    }
  });
});

describe('orcamento: a coluna da descrição (S2 AC 5)', () => {
  const comDescricao = (...descricoes: string[]) =>
    paginas(ANA, { ...MARIA, itens: descricoes.map((descricao) => ({ descricao, quantidade: 2, valorCentavos: 15000 })) })[0];

  it.each([
    ['200 "x"', 'x'.repeat(200)],
    ['200 "W"', 'W'.repeat(200)],
  ])('[C67] %s sem espaço é quebrada dentro da coluna "Descrição"', (_caso, descricao) => {
    const pagina = comDescricao(descricao);
    const qtd = acharTexto(pagina, 'Qtd.');
    const pedacos = textosDa(pagina).filter((t) => /^[xW]+$/.test(t.texto));
    expect(pedacos.length).toBeGreaterThan(1);
    expect(pedacos.map((p) => p.texto).join('')).toBe(descricao);
    for (const p of pedacos) {
      expect(p.x).toBeGreaterThanOrEqual(MARGEM - FOLGA);
      expect(p.x + p.largura).toBeLessThan(qtd.x);
    }
  });

  it('[C67] uma descrição de 3 linhas deixa a linha da tabela com a altura das 3, e os números alinhados à direita no alto', () => {
    // A primeira descrição que o layout quebra em 3 linhas.
    let descricao = '';
    let pedacos: ReturnType<typeof textosDa> = [];
    let pagina: Pagina | undefined;
    for (let n = 1; n < 80 && pedacos.length !== 3; n++) {
      descricao = Array(n).fill('palavra').join(' ');
      pagina = comDescricao(descricao, 'Segundo item');
      pedacos = textosDa(pagina).filter((t) => /^palavra( palavra)*$/.test(t.texto));
    }
    expect(pedacos).toHaveLength(3);
    const p = pagina!;
    const [primeiro, , terceiro] = [...pedacos].sort((a, b) => a.y - b.y);

    // Qtd., Valor unit. e Total na base da primeira linha da descrição, com a ponta direita na do cabeçalho.
    const numerosDaLinha = textosDa(p).filter((t) => Math.abs(t.y - primeiro.y) < 0.01 && t !== primeiro);
    expect(numerosDaLinha.map((t) => t.texto)).toEqual(['2', 'R$ 150,00', 'R$ 300,00']);
    for (const [cabecalho, numero] of [['Qtd.', '2'], ['Valor unit.', 'R$ 150,00'], ['Total', 'R$ 300,00']]) {
      const c = acharTexto(p, cabecalho);
      const n = numerosDaLinha.find((t) => t.texto === numero)!;
      expect(n.x + n.largura).toBeCloseTo(c.x + c.largura, 2);
    }

    // A linha seguinte começa depois da terceira linha da descrição, com o filete entre as duas.
    const segundo = acharTexto(p, 'Segundo item');
    expect(caixaDoTexto(segundo).topo).toBeGreaterThan(caixaDoTexto(terceiro).base);
    const filetes = p.elementos.filter(
      (e): e is Extract<Elemento, { tipo: 'linha' }> =>
        e.tipo === 'linha' && e.y1 === e.y2 && e.y1 > caixaDoTexto(terceiro).base && e.y1 < caixaDoTexto(segundo).topo,
    );
    expect(filetes).toHaveLength(1);
  });
});
