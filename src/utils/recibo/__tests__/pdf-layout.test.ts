import { beforeAll, describe, expect, it } from 'vitest';
import type { DocumentoParaPdf } from '@/utils/documentos/documento';
import { montarPaginas, type Elemento, type Medidor, type Pagina } from '@/utils/documentos/layout';
import { NEGOCIO_PADRAO, type Negocio } from '@/utils/documentos/negocio';
import { reciboPadrao, type Recibo } from '@/utils/recibo/armazenamento';
import type { Assinatura } from '@/utils/recibo/assinatura';
import { documentoDoRecibo } from '@/utils/recibo/documento';
import { acharTexto, caixaDoTexto, linhas, medidorDaHelvetica, textosDa, type Texto } from '@/test/pdf';

// A4 em pé com margens de 40 pt (door 4).
const LARGURA = 595.28;
const ALTURA = 841.89;
const MARGEM = 40;
const DIREITA = LARGURA - MARGEM;
const CENTRO = LARGURA / 2;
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
const LOGO = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', largura: 200, altura: 60 };
const MARIA: Recibo = {
  ...reciboPadrao('2026-12-19'),
  numero: 7,
  proximoNumero: 8,
  pagador: { nome: 'Maria José Souza', telefone: '11912345678', documento: '12345678909', endereco: '' },
  valorCentavos: 35091,
  referente: 'Cortina de linho sob medida, 2,80 m × 2,60 m; Instalação do trilho (orçamento nº 12)',
  forma: 'pix',
  cidade: 'São Paulo - SP',
  observacoes: '',
  assinante: 'Ana Paula Ribeiro',
};
const RABISCO: Assinatura = { dataUrl: 'data:image/png;base64,cmFiaXNjbw==', largura: 600, altura: 100 };
const RECEBI_DO_EXEMPLO =
  'Recebi de Maria José Souza, CPF 123.456.789-09, a importância de R$ 350,91 (trezentos e cinquenta reais e noventa e um centavos), referente a Cortina de linho sob medida, 2,80 m × 2,60 m; Instalação do trilho (orçamento nº 12).';
const FRASE_FINAL = 'Para clareza, firmo o presente recibo.';

let medir: Medidor;
beforeAll(async () => {
  medir = await medidorDaHelvetica();
});

const paginas = (negocio: Negocio = ANA, recibo: Recibo = MARIA, assinatura: Assinatura | null = RABISCO) =>
  montarPaginas(documentoDoRecibo(negocio, recibo, assinatura), medir);
const primeira = (negocio?: Negocio, recibo?: Recibo, assinatura?: Assinatura | null) => paginas(negocio, recibo, assinatura)[0];
const todosOsTextos = (pagina: Pagina) => textosDa(pagina).map((t) => t.texto).join('\n');

type Imagem = Extract<Elemento, { tipo: 'imagem' }>;
type Moldura = Extract<Elemento, { tipo: 'moldura' }>;
type Linha = Extract<Elemento, { tipo: 'linha' }>;
const imagens = (pagina: Pagina) => pagina.elementos.filter((e): e is Imagem => e.tipo === 'imagem');
const molduras = (pagina: Pagina) => pagina.elementos.filter((e): e is Moldura => e.tipo === 'moldura');

/** O parágrafo do "Recebi de": os textos de 11 pt que começam na margem, de cima para baixo, juntos com um espaço. */
const paragrafo = (pagina: Pagina) =>
  textosDa(pagina)
    .filter((t) => t.tamanho === 11 && Math.abs(t.x - MARGEM) < FOLGA)
    .sort((a, b) => a.y - b.y)
    .map((t) => t.texto)
    .join(' ');

/** A linha da assinatura: o filete de 260 pt centrado na página. */
const linhaDaAssinatura = (pagina: Pagina): Linha => {
  const achada = pagina.elementos.find(
    (e): e is Linha => e.tipo === 'linha' && Math.abs((e.x1 + e.x2) / 2 - CENTRO) < 0.5 && Math.abs(e.x2 - e.x1 - 260) < 0.5,
  );
  if (!achada) throw new Error('Sem a linha da assinatura');
  return achada;
};
/** Os textos embaixo da linha da assinatura e acima do rodapé, de cima para baixo. */
const embaixoDaLinha = (pagina: Pagina): Texto[] => {
  const y = linhaDaAssinatura(pagina).y1;
  return textosDa(pagina)
    .filter((t) => t.y > y && t.tamanho >= 9)
    .sort((a, b) => a.y - b.y);
};

function foraDasMargens(pagina: Pagina): Elemento[] {
  const dentro = (x: number, y: number) =>
    x >= MARGEM - FOLGA && x <= LARGURA - MARGEM + FOLGA && y >= MARGEM - FOLGA && y <= ALTURA - MARGEM + FOLGA;
  return pagina.elementos.filter((e) => {
    if (e.tipo === 'texto') {
      const c = caixaDoTexto(e);
      return !(dentro(c.esquerda, c.topo) && dentro(c.direita, c.base));
    }
    if (e.tipo === 'linha') return !(dentro(e.x1, e.y1) && dentro(e.x2, e.y2));
    if (e.tipo === 'moldura') {
      const meia = e.espessura / 2;
      return !(dentro(e.x - meia, e.y - meia) && dentro(e.x + e.largura + meia, e.y + e.altura + meia));
    }
    return !(dentro(e.x, e.y) && dentro(e.x + e.largura, e.y + e.altura));
  });
}

/** O recibo com cada texto no maior tamanho que os limites deixam, sem espaço, com a letra dada. */
function nosLimites(letra: string): [Negocio, Recibo] {
  const r = (n: number) => letra.repeat(n);
  return [
    { ...ANA, nome: r(80), email: r(120), endereco: r(150), logo: { dataUrl: LOGO.dataUrl, largura: 56, altura: 56 } },
    {
      ...MARIA,
      numero: 999999,
      pagador: { ...MARIA.pagador, nome: r(80), endereco: r(150) },
      valorCentavos: 999_999_999,
      referente: r(200),
      cidade: r(60),
      observacoes: r(300),
      assinante: r(80),
    },
  ];
}

describe('recibo: o layout do PDF dentro da página (door 4)', () => {
  it('[C56] o recibo do exemplo tem todo texto, linha, moldura e imagem dentro das margens de 40 pt, numa página', () => {
    const todas = paginas({ ...ANA, logo: LOGO });
    expect(todas).toHaveLength(1);
    expect(imagens(todas[0])).toHaveLength(2);
    expect(molduras(todas[0])).toHaveLength(1);
    expect(foraDasMargens(todas[0])).toEqual([]);
  });

  it.each(['W', 'M', 'x'])('[C56] [C64] com os textos nos limites, todos de "%s" sem espaço, tudo cabe em 1 página, dentro das margens', (letra) => {
    const [negocio, recibo] = nosLimites(letra);
    const todas = paginas(negocio, recibo, { ...RABISCO, largura: 400, altura: 200 });
    expect(todas).toHaveLength(1);
    expect(foraDasMargens(todas[0])).toEqual([]);
    // Nada passa do fim do conteúdo, que fica acima do filete do rodapé.
    const rodape = acharTexto(todas[0], 'Página 1 de 1');
    for (const t of textosDa(todas[0]).filter((t) => t !== rodape && !t.texto.startsWith('Feito grátis'))) {
      expect(caixaDoTexto(t).base).toBeLessThan(rodape.y - 8);
    }
    // O texto é quebrado: nenhuma linha é mais larga que a área útil.
    for (const t of textosDa(todas[0])) expect(t.largura).toBeLessThanOrEqual(DIREITA - MARGEM + FOLGA);
    // O texto inteiro está na página: o "Referente a" e as observações não perdem letra.
    const texto = textosDa(todas[0]).map((t) => t.texto).join('');
    expect(texto.split(letra).length - 1).toBeGreaterThanOrEqual(80 * 3 + 120 + 150 + 200 + 60 + 300);
  });
});

describe('recibo: o conteúdo do PDF (S2 AC 4)', () => {
  it('[C57] o recibo do exemplo traz as linhas na ordem do door 4', () => {
    const pagina = primeira({ ...ANA, logo: LOGO });
    const ls = linhas(pagina);

    // 1 e 2: o negócio à esquerda, com o logo; o número e a data à direita.
    const nome = acharTexto(pagina, 'Ateliê da Ana');
    const numero = acharTexto(pagina, 'Recibo nº 7');
    const data = acharTexto(pagina, 'Data: 19/12/2026');
    const [logo] = imagens(pagina).sort((a, b) => a.y - b.y);
    expect(logo.x).toBeCloseTo(MARGEM, 2);
    expect(nome.x).toBeGreaterThan(logo.x + logo.largura);
    expect(numero.x).toBeGreaterThan(nome.x + nome.largura);
    expect(numero.y).toBeLessThan(data.y);

    // 3: o quadro "Valor recebido" com o valor, abaixo do topo.
    const [moldura] = molduras(pagina);
    const rotulo = acharTexto(pagina, 'Valor recebido');
    const valor = acharTexto(pagina, 'R$ 350,91');
    const fimDoTopo = Math.max(logo.y + logo.altura, ...['CNPJ 12.345.678/0001-90', 'Rua das Flores, 120 - Vila Mariana, São Paulo - SP'].map((t) => acharTexto(pagina, t).y));
    expect(moldura.y).toBeGreaterThan(fimDoTopo);
    expect(rotulo.y).toBeGreaterThan(moldura.y);
    expect(rotulo.y).toBeLessThan(moldura.y + moldura.altura);
    expect(valor.y).toBeCloseTo(rotulo.y, 2);
    expect(valor.x + valor.largura).toBeCloseTo(DIREITA - 13, 2);

    // 4: o "Recebi de", inteiro, em 11 pt, depois do quadro.
    expect(paragrafo(pagina)).toBe(RECEBI_DO_EXEMPLO);
    const primeiraDoParagrafo = textosDa(pagina).find((t) => t.texto.startsWith('Recebi de'))!;
    expect(primeiraDoParagrafo.y).toBeGreaterThan(moldura.y + moldura.altura);

    // 5 a 7: a forma, a frase final e o local e a data, nessa ordem.
    const ordem = ['Forma de pagamento: Pix', FRASE_FINAL, 'São Paulo - SP, 19 de dezembro de 2026.'];
    const posicoes = ordem.map((linha) => ls.indexOf(linha));
    expect(posicoes.every((p) => p >= 0), JSON.stringify(ls)).toBe(true);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
    expect(acharTexto(pagina, 'Forma de pagamento:').y).toBeGreaterThan(Math.max(...textosDa(pagina).filter((t) => t.tamanho === 11 && t.x === MARGEM).map((t) => t.y)));

    // 8: a assinatura sobre a linha, e embaixo quem assina, o negócio e o CNPJ.
    const local = acharTexto(pagina, 'São Paulo - SP, 19 de dezembro de 2026.');
    const linha = linhaDaAssinatura(pagina);
    const rabisco = imagens(pagina).find((i) => i.dataUrl === RABISCO.dataUrl)!;
    expect(rabisco.y).toBeGreaterThan(local.y);
    expect(linha.y1).toBeGreaterThan(rabisco.y);
    expect(embaixoDaLinha(pagina).map((t) => t.texto)).toEqual(['Ana Paula Ribeiro', 'Ateliê da Ana', 'CNPJ 12.345.678/0001-90']);

    expect(todosOsTextos(pagina)).not.toMatch(/Para:|Válido/);
  });

  it.each<[string, Partial<Negocio>, string[], string[]]>([
    ['só o CNPJ', { documento: '12345678000190' }, ['CNPJ 12.345.678/0001-90'], ['CPF', 'WhatsApp', '@', 'Rua']],
    ['só o CPF', { documento: '12345678909' }, ['CPF 123.456.789-09'], ['CNPJ', 'WhatsApp', '@', 'Rua']],
    ['só o WhatsApp', { telefone: '11987654321' }, ['WhatsApp (11) 98765-4321'], ['CPF', 'CNPJ', '@', 'Rua']],
    ['só o e-mail', { email: 'ana@ateliedaana.com.br' }, ['ana@ateliedaana.com.br'], ['CPF', 'CNPJ', 'WhatsApp', 'Rua']],
    ['só o endereço', { endereco: 'Rua das Flores, 120' }, ['Rua das Flores, 120'], ['CPF', 'CNPJ', 'WhatsApp', '@']],
    ['nenhum', {}, [], ['CPF', 'CNPJ', 'WhatsApp', '@', 'Rua']],
  ])('[C58] o topo com %s', (_caso, parte, tem, naoTem) => {
    // Sem o documento de quem pagou, o que aparece de CPF ou CNPJ só pode ser do negócio.
    const negocio = { ...NEGOCIO_PADRAO, nome: 'Ateliê da Ana', ...parte };
    const recibo = { ...MARIA, pagador: { ...MARIA.pagador, documento: '' } };
    const pagina = primeira(negocio, recibo, null);
    const numero = acharTexto(pagina, 'Recibo nº 7');
    const doTopo = textosDa(pagina).filter((t) => t.y < numero.y + 60 && t !== numero);
    const textos = doTopo.map((t) => t.texto);
    expect(textos).toContain('Ateliê da Ana');
    for (const t of tem) expect(textos).toContain(t);
    for (const t of naoTem) expect(todosOsTextos(pagina)).not.toContain(t);
    // Embaixo do número só a data do pagamento.
    const aDireita = doTopo.filter((t) => t.x > numero.x - 1 && t.y > numero.y);
    expect(aDireita.map((t) => t.texto)).toEqual(['Data: 19/12/2026']);
  });

  it('[C58] a data do cabeçalho é a do pagamento', () => {
    expect(textosDa(primeira(ANA, { ...MARIA, data: '2027-01-03' })).map((t) => t.texto)).toContain('Data: 03/01/2027');
  });

  it.each([
    [400, 120],
    [120, 400],
    [56, 56],
  ])('[C59] o logo de %i × %i sai no cabeçalho, dentro das margens e com até 56 pt de altura', (largura, altura) => {
    const pagina = primeira({ ...ANA, logo: { dataUrl: LOGO.dataUrl, largura, altura } }, MARIA, null);
    const logos = imagens(pagina);
    expect(logos).toHaveLength(1);
    expect(logos[0].altura).toBeLessThanOrEqual(56 + FOLGA);
    expect(logos[0].x).toBeCloseTo(MARGEM, 2);
    expect(logos[0].y).toBeCloseTo(MARGEM, 2);
    expect(logos[0].y).toBeLessThan(acharTexto(pagina, 'Valor recebido').y);
    expect(foraDasMargens(pagina)).toEqual([]);
  });

  it('[C59] sem logo nada é desenhado no lugar dele: o nome começa na margem', () => {
    const pagina = primeira(ANA, MARIA, null);
    expect(imagens(pagina)).toEqual([]);
    expect(acharTexto(pagina, 'Ateliê da Ana').x).toBeCloseTo(MARGEM, 2);
  });

  it.each([
    [1, 'R$ 0,01'],
    [35091, 'R$ 350,91'],
    [999_999_999, 'R$ 9.999.999,99'],
  ])('[C60] o quadro "Valor recebido" com %i centavos: rótulo à esquerda, "%s" à direita, em negrito e maior, dentro da moldura', (centavos, texto) => {
    const pagina = primeira(ANA, { ...MARIA, valorCentavos: centavos });
    const [moldura] = molduras(pagina);
    const rotulo = acharTexto(pagina, 'Valor recebido');
    const valor = acharTexto(pagina, texto);
    expect(valor.negrito).toBe(true);
    expect(rotulo.negrito).toBe(false);
    expect(valor.tamanho).toBeGreaterThan(rotulo.tamanho);
    expect(valor.y).toBeCloseTo(rotulo.y, 2);
    expect(rotulo.x).toBeLessThan(CENTRO);
    expect(valor.x + valor.largura).toBeGreaterThan(CENTRO);
    expect(valor.x).toBeGreaterThan(rotulo.x + rotulo.largura);
    for (const t of [rotulo, valor]) {
      const c = caixaDoTexto(t);
      expect(c.esquerda).toBeGreaterThan(moldura.x);
      expect(c.direita).toBeLessThan(moldura.x + moldura.largura);
      expect(c.topo).toBeGreaterThan(moldura.y);
      expect(c.base).toBeLessThan(moldura.y + moldura.altura);
    }
    // Logo depois do cabeçalho: nada entre o filete do topo e o quadro.
    const fileteDoTopo = pagina.elementos.find((e): e is Linha => e.tipo === 'linha' && e.x1 === MARGEM && e.x2 === DIREITA)!;
    expect(fileteDoTopo.y1).toBeLessThan(moldura.y);
    expect(pagina.elementos.filter((e) => e.tipo === 'texto' && e.y > fileteDoTopo.y1 && e.y < moldura.y)).toEqual([]);
    expect(moldura.y - fileteDoTopo.y1).toBeLessThan(20);
  });

  it.each<[string, string, string]>([
    ['sem documento', '', ''],
    ['com CPF', '12345678909', ', CPF 123.456.789-09'],
    ['com CNPJ', '12345678000190', ', CNPJ 12.345.678/0001-90'],
  ])('[C61] o "Recebi de" %s', (_caso, documento, trecho) => {
    const recibo = { ...MARIA, pagador: { ...MARIA.pagador, documento }, referente: 'conserto da geladeira' };
    const pagina = primeira(ANA, recibo, null);
    expect(paragrafo(pagina)).toBe(
      `Recebi de Maria José Souza${trecho}, a importância de R$ 350,91 (trezentos e cinquenta reais e noventa e um centavos), referente a conserto da geladeira.`,
    );
    expect(todosOsTextos(pagina)).not.toContain('Para:');
  });

  it.each([
    ['pix', 'Pix'],
    ['dinheiro', 'Dinheiro'],
    ['credito', 'Cartão de crédito'],
    ['debito', 'Cartão de débito'],
    ['boleto', 'Boleto'],
    ['transferencia', 'Transferência'],
  ] as const)('[C62] a forma %s sai "Forma de pagamento: %s"', (forma, rotulo) => {
    expect(linhas(primeira(ANA, { ...MARIA, forma }))).toContain(`Forma de pagamento: ${rotulo}`);
  });

  it('[C62] "Observações: {texto}" só sai quando as observações têm texto', () => {
    const com = linhas(primeira(ANA, { ...MARIA, observacoes: 'Pago em duas vezes' }));
    expect(com).toContain('Observações: Pago em duas vezes');
    expect(com.indexOf('Observações: Pago em duas vezes')).toBe(com.indexOf('Forma de pagamento: Pix') + 1);
    for (const vazias of ['', '   ']) {
      expect(todosOsTextos(primeira(ANA, { ...MARIA, observacoes: vazias }))).not.toContain('Observações');
    }
  });

  it.each([
    ['com a cidade', 'São Paulo - SP', 'São Paulo - SP, 19 de dezembro de 2026.'],
    ['sem a cidade', '', '19 de dezembro de 2026.'],
    ['com a cidade só de espaços', '   ', '19 de dezembro de 2026.'],
  ])('[C63] o local e a data %s, depois da frase final e com o fim na margem direita', (_caso, cidade, texto) => {
    const pagina = primeira(ANA, { ...MARIA, cidade });
    const local = acharTexto(pagina, texto);
    expect(local.x + local.largura).toBeCloseTo(DIREITA, 2);
    expect(local.y).toBeGreaterThan(acharTexto(pagina, FRASE_FINAL).y);
    expect(local.tamanho).toBe(11);
  });

  it.each<[string, Partial<Negocio>, string, string[]]>([
    ['sem quem assina', {}, '', ['Ateliê da Ana', 'CNPJ 12.345.678/0001-90']],
    ['com quem assina diferente do negócio', {}, 'Ana Paula Ribeiro', ['Ana Paula Ribeiro', 'Ateliê da Ana', 'CNPJ 12.345.678/0001-90']],
    ['com quem assina igual ao negócio em outra caixa', {}, '  ateliê DA ana ', ['ateliê DA ana', 'CNPJ 12.345.678/0001-90']],
    ['sem documento do negócio', { documento: '' }, 'Ana Paula Ribeiro', ['Ana Paula Ribeiro', 'Ateliê da Ana']],
    ['com CPF do negócio', { documento: '12345678909' }, '', ['Ateliê da Ana', 'CPF 123.456.789-09']],
  ])('[C66] a assinatura %s', (_caso, negocio, assinante, embaixo) => {
    const pagina = primeira({ ...ANA, ...negocio }, { ...MARIA, assinante }, null);
    const textos = embaixoDaLinha(pagina);
    expect(textos.map((t) => t.texto)).toEqual(embaixo);
    // O nome em negrito; tudo centrado na página.
    expect(textos[0].negrito).toBe(true);
    for (const t of textos.slice(1)) expect(t.negrito).toBe(false);
    for (const t of textos) expect(t.x + t.largura / 2).toBeCloseTo(CENTRO, 1);
    // Depois da data.
    expect(linhaDaAssinatura(pagina).y1).toBeGreaterThan(acharTexto(pagina, 'São Paulo - SP, 19 de dezembro de 2026.').y);
  });

  it('[C66] com a imagem, ela sai sobre a linha', () => {
    const pagina = primeira(ANA, MARIA, RABISCO);
    const linha = linhaDaAssinatura(pagina);
    const [rabisco] = imagens(pagina);
    expect(rabisco.y).toBeLessThan(linha.y1);
    expect(rabisco.y + rabisco.altura).toBeGreaterThanOrEqual(linha.y1 - 2);
  });

  it.each([
    [600, 100, 200, 33.33],
    [400, 200, 96, 48],
    [100, 100, 48, 48],
    [1000, 400, 120, 48],
  ])('[C67] a assinatura de %i × %i sai %f × %f, centrada sobre a linha', (largura, altura, l, a) => {
    const pagina = primeira(ANA, MARIA, { ...RABISCO, largura, altura });
    const [imagem] = imagens(pagina);
    expect(imagem.largura).toBeCloseTo(l, 2);
    expect(imagem.altura).toBeCloseTo(a, 2);
    expect(imagem.x + imagem.largura / 2).toBeCloseTo(CENTRO, 2);
    const linha = linhaDaAssinatura(pagina);
    expect(imagem.y).toBeLessThan(linha.y1);
    expect(imagem.y + imagem.altura).toBeGreaterThanOrEqual(linha.y1);
    expect(imagem.y + imagem.altura).toBeLessThanOrEqual(linha.y1 + 6 + FOLGA);
    expect(imagem.y).toBeGreaterThan(acharTexto(pagina, 'São Paulo - SP, 19 de dezembro de 2026.').y);
  });

  it('[C67] sem assinatura nada é desenhado sobre a linha', () => {
    const pagina = primeira(ANA, MARIA, null);
    const linha = linhaDaAssinatura(pagina);
    const local = acharTexto(pagina, 'São Paulo - SP, 19 de dezembro de 2026.');
    expect(imagens(pagina)).toEqual([]);
    expect(pagina.elementos.filter((e) => e.tipo !== 'linha' && 'y' in e && e.y > local.y && e.y < linha.y1)).toEqual([]);
  });

  it.each<[string, Partial<Negocio>, Partial<Recibo>]>([
    ['o negócio', { nome: 'Ateliê 🎉 da Ana' }, { assinante: 'Ana Paula Ribeiro' }],
    ['quem pagou', {}, { pagador: { ...MARIA.pagador, nome: 'Ateliê 🎉 da Ana' } }],
    ['"Referente a"', {}, { referente: 'Ateliê 🎉 da Ana' }],
    ['as observações', {}, { observacoes: 'Ateliê 🎉 da Ana' }],
    ['a cidade', {}, { cidade: 'Ateliê 🎉 da Ana' }],
    ['quem assina', {}, { assinante: 'Ateliê 🎉 da Ana' }],
  ])('[C69] o emoji em %s sai do texto e o resto fica', (_caso, negocio, recibo) => {
    const texto = todosOsTextos(primeira({ ...ANA, ...negocio }, { ...MARIA, ...recibo })).replace(/\n/g, ' ');
    expect(texto).toContain('Ateliê  da Ana');
    expect(texto).not.toContain('🎉');
  });

  it('[C69] "ç", "ã", "×", "º", "·" e "…" saem intactos', () => {
    const referente = 'ação × nº 1 · bainha…';
    expect(paragrafo(primeira(ANA, { ...MARIA, referente }))).toContain(`referente a ${referente}.`);
  });
});

describe('recibo: o documento da base estendido (door 3)', () => {
  const BASE: DocumentoParaPdf = {
    titulo: 'Recibo',
    numero: 1,
    linhasDoCabecalho: ['Data: 19/12/2026'],
    negocio: { nome: 'Ateliê da Ana', linhas: [], logo: null },
    blocos: [
      { titulo: '', texto: 'Um parágrafo sem título.' },
      { titulo: 'Forma de pagamento', texto: 'Pix' },
    ],
    fraseFinal: 'A frase final.',
  };
  const montar = (d: DocumentoParaPdf) => montarPaginas(d, medir)[0];

  it('[C122] sem cliente o layout não tem a seção "Para:"', () => {
    expect(todosOsTextos(montar(BASE))).not.toContain('Para');
    expect(todosOsTextos(montar({ ...BASE, cliente: { rotulo: 'Para', nome: 'Maria', linhas: [] } }))).toContain('Para: Maria');
  });

  it('[C122] o bloco com título "" sai só com o texto, sem rótulo e sem os dois-pontos', () => {
    const pagina = montar(BASE);
    const t = acharTexto(pagina, 'Um parágrafo sem título.');
    expect(t.x).toBeCloseTo(MARGEM, 2);
    expect(textosDa(pagina).filter((x) => Math.abs(x.y - t.y) < 1)).toEqual([t]);
    expect(textosDa(pagina).map((x) => x.texto)).not.toContain(':');
    expect(linhas(pagina)).toContain('Forma de pagamento: Pix');
  });

  it('[C122] o destaque vira o quadro logo depois do cabeçalho, antes dos blocos', () => {
    const pagina = montar({ ...BASE, destaque: { rotulo: 'Valor recebido', valor: 'R$ 1,00' } });
    const [moldura] = molduras(pagina);
    expect(moldura).toBeDefined();
    const fileteDoTopo = pagina.elementos.find((e): e is Linha => e.tipo === 'linha' && e.x1 === MARGEM && e.x2 === DIREITA)!;
    expect(moldura.y).toBeGreaterThan(fileteDoTopo.y1);
    expect(moldura.y + moldura.altura).toBeLessThan(acharTexto(pagina, 'Um parágrafo sem título.').y);
    expect(acharTexto(pagina, 'R$ 1,00').y).toBeLessThan(moldura.y + moldura.altura);
    expect(molduras(montar(BASE))).toEqual([]);
  });

  it('[C122] a assinatura vem depois da frase final', () => {
    const pagina = montar({
      ...BASE,
      assinatura: { localEData: '19 de dezembro de 2026.', nome: 'Ana', linhas: ['Ateliê da Ana'], imagem: null },
    });
    const frase = acharTexto(pagina, 'A frase final.');
    expect(acharTexto(pagina, '19 de dezembro de 2026.').y).toBeGreaterThan(frase.y);
    expect(linhaDaAssinatura(pagina).y1).toBeGreaterThan(frase.y);
    expect(acharTexto(pagina, 'Ana').y).toBeGreaterThan(linhaDaAssinatura(pagina).y1);
    expect(() => linhaDaAssinatura(montar(BASE))).toThrow();
  });
});
