import { describe, it, expect } from 'vitest';
import { CAMPOS_VAZIOS, NOMES_DOS_CAMPOS, type Campos } from '../campos';
import { assinaturaDosCampos, urlDoIcone, type Aparencia } from '../html';
import { CORES_DA_ASSINATURA } from '../cores';

const MODELOS = ['classico', 'empilhado', 'compacto'] as const;
const IMAGENS = ['iniciais', 'internet', 'nenhuma'] as const;
const COMBINACOES = MODELOS.flatMap((modelo) => IMAGENS.map((imagem) => ({ modelo, imagem })));
const REDES = ['whatsapp', 'instagram', 'facebook', 'linkedin', 'tiktok', 'youtube'] as const;

const ANA: Campos = {
  ...CAMPOS_VAZIOS,
  nome: 'Ana Souza',
  cargo: 'Confeiteira',
  empresa: 'Doces da Ana',
  frase: 'Encomendas com 2 dias de antecedência.',
  whatsapp: '11 98765-4321',
  telefone: '1134567890',
  email: 'contato@docesdaana.com.br',
  site: 'unumbio.app/docesdaana',
  endereco: 'Rua das Flores, 120 - Centro, Campinas - SP',
  instagram: '@docesdaana',
  facebook: 'facebook.com/docesdaana',
  linkedin: 'linkedin.com/in/anasouza',
  tiktok: '@docesdaana',
  youtube: 'youtube.com/@docesdaana',
  imagemUrl: 'https://docesdaana.com.br/logo.png',
};

const aparencia = (parte: Partial<Aparencia> = {}): Aparencia => ({ modelo: 'classico', cor: '#0a1c82', imagem: 'iniciais', ...parte });
const dom = (html: string) => {
  const caixa = document.createElement('div');
  caixa.innerHTML = html;
  return caixa;
};
const estilo = (el: Element | null) => el?.getAttribute('style') ?? '';
const spanComTexto = (raiz: Element, texto: string) =>
  Array.from(raiz.querySelectorAll('span')).find((s) => s.textContent === texto) ?? null;

describe('Door 2: a tabela de fora', () => {
  it.each(MODELOS)('[C46] o modelo %s abre com a tabela e o estilo do door 2', (modelo) => {
    for (const imagem of IMAGENS) {
      const html = assinaturaDosCampos(ANA, aparencia({ modelo, imagem }));
      expect(
        html.startsWith(
          '<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#3c4250">',
        ),
      ).toBe(true);
      expect(html.endsWith('</table>')).toBe(true);
    }
  });

  it.each(COMBINACOES)('[C47] $modelo com $imagem não tem estilo, classe, fonte, div, script nem data:', (escolha) => {
    const html = assinaturaDosCampos(ANA, aparencia(escolha));
    expect(html.length).toBeGreaterThan(500);
    for (const proibido of ['<style', 'class=', '@import', '@font-face', '<link', '<script', '<div', 'data:']) {
      expect(html.toLowerCase()).not.toContain(proibido);
    }
  });
});

describe('Door 2: estrutura dos modelos (S1 AC 9)', () => {
  it('[C27] Clássico: imagem numa célula à esquerda e o texto numa célula com filete à esquerda', () => {
    const raiz = dom(assinaturaDosCampos(ANA, aparencia({ modelo: 'classico', cor: '#7a1335' })));
    const linhas = raiz.querySelector('table')!.rows;
    expect(linhas).toHaveLength(1);
    const [celulaDaImagem, celulaDoTexto] = Array.from(linhas[0].cells);
    expect(linhas[0].cells).toHaveLength(2);
    expect(celulaDaImagem.querySelector('td[bgcolor]')?.textContent).toBe('AS');
    expect(estilo(celulaDoTexto)).toContain('border-left:2px solid #7a1335');
    expect(celulaDoTexto.textContent).toContain('Ana Souza');
  });

  it('[C27] Empilhado: imagem numa linha acima e o texto numa linha com filete em cima', () => {
    const raiz = dom(assinaturaDosCampos(ANA, aparencia({ modelo: 'empilhado', cor: '#7a1335' })));
    const linhas = raiz.querySelector('table')!.rows;
    expect(linhas).toHaveLength(2);
    expect(linhas[0].cells).toHaveLength(1);
    expect(linhas[0].querySelector('td[bgcolor]')?.textContent).toBe('AS');
    expect(linhas[1].cells).toHaveLength(1);
    expect(estilo(linhas[1].cells[0])).toContain('border-top:2px solid #7a1335');
    expect(linhas[1].textContent).toContain('Ana Souza');
  });

  it('[C27] Compacto: uma célula só, sem imagem', () => {
    const raiz = dom(assinaturaDosCampos(ANA, aparencia({ modelo: 'compacto' })));
    const tabela = raiz.querySelector('table')!;
    expect(tabela.rows).toHaveLength(1);
    expect(tabela.rows[0].cells).toHaveLength(1);
    expect(raiz.querySelectorAll('table')).toHaveLength(1);
    expect(raiz.querySelector('td[bgcolor]')).toBeNull();
  });

  it('[C27] Clássico e Empilhado sem imagem ficam só com a célula do texto', () => {
    const classico = dom(assinaturaDosCampos(ANA, aparencia({ modelo: 'classico', imagem: 'nenhuma' }))).querySelector('table')!;
    expect(classico.rows).toHaveLength(1);
    expect(classico.rows[0].cells).toHaveLength(1);
    expect(estilo(classico.rows[0].cells[0])).toContain('border-left:2px solid');
    const empilhado = dom(assinaturaDosCampos(ANA, aparencia({ modelo: 'empilhado', imagem: 'nenhuma' }))).querySelector('table')!;
    expect(empilhado.rows).toHaveLength(1);
    expect(estilo(empilhado.rows[0].cells[0])).toContain('border-top:2px solid');
  });
});

describe('Imagem (S1 AC 11)', () => {
  it('[C33] "Iniciais do nome" põe a célula das iniciais e "Sem imagem" não põe imagem', () => {
    const iniciais = dom(assinaturaDosCampos(ANA, aparencia({ imagem: 'iniciais' })));
    expect(iniciais.querySelector('td[bgcolor]')?.textContent).toBe('AS');
    const sem = dom(assinaturaDosCampos(ANA, aparencia({ imagem: 'nenhuma' })));
    expect(sem.querySelector('td[bgcolor]')).toBeNull();
    expect(sem.querySelector('img[width="80"]')).toBeNull();
    expect(Array.from(sem.querySelectorAll('img')).every((img) => img.getAttribute('width') === '20')).toBe(true);
  });

  it.each(IMAGENS)('[C34] no Compacto a escolha %s não põe imagem', (imagem) => {
    const raiz = dom(assinaturaDosCampos(ANA, aparencia({ modelo: 'compacto', imagem })));
    expect(raiz.querySelector('td[bgcolor]')).toBeNull();
    expect(raiz.querySelector('img[width="80"]')).toBeNull();
    expect(raiz.innerHTML).not.toContain('docesdaana.com.br/logo.png');
    expect(raiz.querySelectorAll('img')).toHaveLength(6);
  });

  it('[C35] endereço que não começa com https:// não entra', () => {
    for (const imagemUrl of ['http://meusite.com/logo.png', 'meusite.com/logo.png']) {
      const html = assinaturaDosCampos({ ...ANA, imagemUrl }, aparencia({ imagem: 'internet' }));
      expect(html).not.toContain('meusite.com');
      expect(dom(html).querySelector('img[width="80"]')).toBeNull();
    }
  });

  it('[C36] a imagem que não carregou fica fora', () => {
    const html = assinaturaDosCampos(ANA, aparencia({ imagem: 'internet' }), { imagemFalhou: true });
    expect(html).not.toContain('logo.png');
    expect(dom(html).querySelector('img[width="80"]')).toBeNull();
  });
});

describe('Door 2: tipografia, iniciais, imagem e links', () => {
  it('[C48] nome, cargo e empresa, rótulos, endereço, ícones e frase com o estilo do door 2', () => {
    const cor = '#0b5d3b';
    for (const modelo of MODELOS) {
      const raiz = dom(assinaturaDosCampos(ANA, aparencia({ modelo, cor })));
      const nome = spanComTexto(raiz, 'Ana Souza');
      expect(estilo(nome)).toContain('font-size:16px');
      expect(estilo(nome)).toContain('font-weight:bold');
      expect(estilo(nome)).toContain(`color:${cor}`);
      const cargo = Array.from(raiz.querySelectorAll('span')).find((s) => s.textContent?.includes('Confeiteira · Doces da Ana'));
      expect(cargo).toBeDefined();
      expect(estilo(cargo!)).toContain('color:#6b7080');
      for (const rotulo of ['WhatsApp', 'Telefone', 'E-mail', 'Site']) {
        const span = spanComTexto(raiz, rotulo);
        expect(estilo(span)).toContain(`color:${cor}`);
        expect(estilo(span)).toContain('font-weight:bold');
      }
      expect(estilo(spanComTexto(raiz, 'Rua das Flores, 120 - Centro, Campinas - SP'))).toContain('color:#6b7080');
      const icones = Array.from(raiz.querySelectorAll('img'));
      expect(icones).toHaveLength(6);
      for (const icone of icones) {
        expect(icone.getAttribute('width')).toBe('20');
        expect(icone.getAttribute('height')).toBe('20');
        expect(estilo(icone)).toContain('width:20px');
        expect(estilo(icone)).toContain('height:20px');
      }
      const frase = spanComTexto(raiz, 'Encomendas com 2 dias de antecedência.');
      expect(estilo(frase)).toContain('font-size:12px');
      expect(estilo(frase)).toContain('font-style:italic');
      expect(estilo(frase)).toContain('color:#6b7080');
    }
  });

  it('[C49] as iniciais saem numa célula de 64 × 64 da cor, com texto branco a 24 px e borda redonda', () => {
    const cor = '#a3195b';
    for (const modelo of ['classico', 'empilhado'] as const) {
      const celula = dom(assinaturaDosCampos(ANA, aparencia({ modelo, cor }))).querySelector('td[bgcolor]')!;
      expect(celula.getAttribute('width')).toBe('64');
      expect(celula.getAttribute('height')).toBe('64');
      expect(celula.getAttribute('bgcolor')).toBe(cor);
      expect(estilo(celula)).toContain(`background-color:${cor}`);
      expect(estilo(celula)).toContain('width:64px');
      expect(estilo(celula)).toContain('height:64px');
      expect(estilo(celula)).toContain('color:#ffffff');
      expect(estilo(celula)).toContain('font-size:24px');
      expect(estilo(celula)).toContain('border-radius:32px');
      expect(celula.textContent).toBe('AS');
    }
  });

  it('[C50] a imagem da internet sai com width="80", height:auto e borda de 8px', () => {
    for (const modelo of ['classico', 'empilhado'] as const) {
      const img = dom(assinaturaDosCampos(ANA, aparencia({ modelo, imagem: 'internet' }))).querySelector('img[width="80"]')!;
      expect(img).not.toBeNull();
      expect(img.getAttribute('src')).toBe('https://docesdaana.com.br/logo.png');
      expect(estilo(img)).toContain('height:auto');
      expect(estilo(img)).toContain('border-radius:8px');
    }
  });

  it('[C51] os links do WhatsApp, do telefone, do e-mail e do site', () => {
    const raiz = dom(assinaturaDosCampos(ANA, aparencia()));
    const links = Array.from(raiz.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links).toEqual(
      expect.arrayContaining([
        'https://wa.me/5511987654321',
        'tel:+551134567890',
        'mailto:contato@docesdaana.com.br',
        'https://unumbio.app/docesdaana',
      ]),
    );
  });

  it.each(['nome', 'cargo', 'empresa', 'frase', 'endereco'] as const)('[C51] o texto digitado em %s sai escapado', (campo) => {
    const html = assinaturaDosCampos({ ...ANA, [campo]: `x <&> "y"` }, aparencia());
    expect(html).toContain('x &lt;&amp;&gt; &quot;y&quot;');
    expect(html).not.toContain('<&>');
  });

  it('[C52] no Clássico e no Empilhado cada contato fica numa linha; no Compacto, numa linha só com " | "', () => {
    for (const modelo of ['classico', 'empilhado'] as const) {
      const raiz = dom(assinaturaDosCampos(ANA, aparencia({ modelo })));
      const texto = raiz.querySelector('td[style*="border-left"], td[style*="border-top"]')!.innerHTML.split('<br>').map((parte) => dom(parte).textContent);
      expect(texto).toEqual(
        expect.arrayContaining([
          'WhatsApp (11) 98765-4321',
          'Telefone (11) 3456-7890',
          'E-mail contato@docesdaana.com.br',
          'Site unumbio.app/docesdaana',
        ]),
      );
    }
    const compacto = dom(assinaturaDosCampos(ANA, aparencia({ modelo: 'compacto' })));
    const linhas = compacto.querySelector('td')!.innerHTML.split('<br>').map((parte) => dom(parte).textContent);
    expect(linhas).toContain(
      'WhatsApp (11) 98765-4321 | Telefone (11) 3456-7890 | E-mail contato@docesdaana.com.br | Site unumbio.app/docesdaana',
    );
  });

  it('[C53] só cargo ou só empresa sai sem " · " sobrando; sem nome, nada', () => {
    for (const modelo of MODELOS) {
      const soCargo = assinaturaDosCampos({ ...CAMPOS_VAZIOS, nome: 'Ana', cargo: 'Confeiteira' }, aparencia({ modelo }));
      expect(soCargo).toContain('Confeiteira');
      expect(soCargo).not.toContain('·');
      const soEmpresa = assinaturaDosCampos({ ...CAMPOS_VAZIOS, nome: 'Ana', empresa: 'Doces da Ana' }, aparencia({ modelo }));
      expect(soEmpresa).toContain('Doces da Ana');
      expect(soEmpresa).not.toContain('·');
      expect(assinaturaDosCampos({ ...ANA, nome: '' }, aparencia({ modelo }))).toBe('');
    }
  });
});

describe('Ícones das redes (S1 AC 13, door 3)', () => {
  it('[C37] saem na ordem WhatsApp, Instagram, Facebook, LinkedIn, TikTok e YouTube, com alt e link do perfil', () => {
    for (const modelo of MODELOS) {
      const raiz = dom(assinaturaDosCampos(ANA, aparencia({ modelo })));
      const icones = Array.from(raiz.querySelectorAll('img[width="20"]'));
      expect(icones.map((img) => img.getAttribute('alt'))).toEqual(['WhatsApp', 'Instagram', 'Facebook', 'LinkedIn', 'TikTok', 'YouTube']);
      expect(icones.map((img) => img.closest('a')?.getAttribute('href'))).toEqual([
        'https://wa.me/5511987654321',
        'https://instagram.com/docesdaana',
        'https://facebook.com/docesdaana',
        'https://linkedin.com/in/anasouza',
        'https://www.tiktok.com/@docesdaana',
        'https://youtube.com/@docesdaana',
      ]);
    }
  });

  it('[C37] só as redes com valor válido; o ícone do WhatsApp sai do campo WhatsApp', () => {
    const raiz = dom(
      assinaturaDosCampos(
        { ...ANA, whatsapp: '(11) 3456-7890', instagram: 'instagram.com/', facebook: '', linkedin: 'linkedin.com', youtube: '' },
        aparencia(),
      ),
    );
    expect(Array.from(raiz.querySelectorAll('img')).map((img) => img.getAttribute('alt'))).toEqual(['TikTok']);
    const soWhatsapp = dom(
      assinaturaDosCampos({ ...CAMPOS_VAZIOS, nome: 'Ana', whatsapp: '11987654321' }, aparencia({ imagem: 'nenhuma' })),
    );
    const icone = soWhatsapp.querySelector('img')!;
    expect(icone.getAttribute('alt')).toBe('WhatsApp');
    expect(icone.closest('a')?.getAttribute('href')).toBe('https://wa.me/5511987654321');
  });

  it.each(CORES_DA_ASSINATURA.flatMap((cor) => REDES.map((rede) => ({ rede, cor: cor.hex, nome: cor.nome }))))(
    '[C54] $rede na cor $nome aponta para /assinatura/v1/$rede-<hex>.png',
    ({ rede, cor }) => {
      const esperado = `https://tools.unumpeople.com.br/assinatura/v1/${rede}-${cor.slice(1).toLowerCase()}.png`;
      expect(esperado).toMatch(/\/assinatura\/v1\/[a-z]+-[0-9a-f]{6}\.png$/);
      expect(urlDoIcone(rede, cor)).toBe(esperado);
      expect(urlDoIcone(rede, cor.toUpperCase())).toBe(esperado);
      const raiz = dom(assinaturaDosCampos(ANA, aparencia({ cor })));
      const alt = { whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube' }[rede];
      expect(raiz.querySelector(`img[alt="${alt}"]`)?.getAttribute('src')).toBe(esperado);
    },
  );
});

describe('Cor (S1 AC 10)', () => {
  it.each(CORES_DA_ASSINATURA.map((c) => [c.nome, c.hex]))('[C30] %s (%s) vai para o nome, os rótulos, o filete, as iniciais e os ícones', (_nome, cor) => {
    const classico = dom(assinaturaDosCampos(ANA, aparencia({ cor })));
    expect(estilo(spanComTexto(classico, 'Ana Souza'))).toContain(`color:${cor}`);
    expect(estilo(spanComTexto(classico, 'WhatsApp'))).toContain(`color:${cor}`);
    expect(estilo(classico.querySelector('td[style*="border-left"]'))).toContain(`border-left:2px solid ${cor}`);
    expect(classico.querySelector('td[bgcolor]')?.getAttribute('bgcolor')).toBe(cor);
    for (const img of Array.from(classico.querySelectorAll('img'))) {
      expect(img.getAttribute('src')).toContain(`-${cor.slice(1)}.png`);
    }
    const empilhado = dom(assinaturaDosCampos(ANA, aparencia({ modelo: 'empilhado', cor })));
    expect(estilo(empilhado.querySelector('td[style*="border-top"]'))).toContain(`border-top:2px solid ${cor}`);
  });
});

describe('Escapar o que a pessoa digita (S1 AC 14)', () => {
  it('[C38] <b>Ana</b> & "Cia" sai literal, escapado e sem elemento novo', () => {
    for (const modelo of MODELOS) {
      const html = assinaturaDosCampos({ ...CAMPOS_VAZIOS, nome: '<b>Ana</b> & "Cia"' }, aparencia({ modelo }));
      expect(html).toContain('&lt;b&gt;Ana&lt;/b&gt; &amp; &quot;Cia&quot;');
      const raiz = dom(html);
      expect(raiz.querySelector('b')).toBeNull();
      expect(spanComTexto(raiz, '<b>Ana</b> & "Cia"')).not.toBeNull();
    }
  });

  const PERMITIDOS = new Set(['TABLE', 'TBODY', 'TR', 'TD', 'SPAN', 'A', 'IMG', 'BR']);
  const ATRIBUTOS = new Set(['cellpadding', 'cellspacing', 'border', 'style', 'width', 'height', 'align', 'valign', 'bgcolor', 'href', 'src', 'alt']);
  const ATAQUE = '"><img src=x onerror=alert(1)>';

  it.each(NOMES_DOS_CAMPOS)('[C39] o ataque no campo %s não cria elemento nem atributo', (campo) => {
    for (const escolha of COMBINACOES) {
      const base = dom(assinaturaDosCampos(ANA, aparencia(escolha)));
      const raiz = dom(assinaturaDosCampos({ ...ANA, [campo]: ATAQUE }, aparencia(escolha)));
      for (const el of Array.from(raiz.querySelectorAll('*'))) {
        expect(PERMITIDOS.has(el.tagName)).toBe(true);
        for (const atributo of Array.from(el.attributes)) expect(ATRIBUTOS.has(atributo.name)).toBe(true);
      }
      expect(raiz.querySelector('img[src="x"]')).toBeNull();
      expect(raiz.querySelectorAll('*').length).toBeLessThanOrEqual(base.querySelectorAll('*').length);
    }
  });

  it.each([
    ['site', 'javascript:alert(1)'],
    ['site', 'JavaScript:alert(1)'],
    ['site', 'data:text/html,<b>x</b>'],
    ['imagemUrl', 'javascript:alert(1)'],
    ['imagemUrl', 'data:image/png;base64,AAAA'],
    ['facebook', 'javascript:alert(1)'],
    ['linkedin', 'javascript://linkedin.com/%0aalert(1)'],
    ['youtube', 'javascript:alert(1)'],
    ['instagram', 'javascript:alert(1)'],
    ['tiktok', 'javascript:alert(1)'],
    ['email', 'javascript:alert(1)'],
    ['whatsapp', 'javascript:alert(1)'],
  ] as const)('[C40] %s com %j não gera href nem src de javascript: ou data:', (campo, valor) => {
    for (const escolha of COMBINACOES) {
      const raiz = dom(assinaturaDosCampos({ ...ANA, [campo]: valor }, aparencia(escolha)));
      for (const el of Array.from(raiz.querySelectorAll('[href], [src]'))) {
        const destino = (el.getAttribute('href') ?? el.getAttribute('src') ?? '').trim().toLowerCase();
        expect(destino.startsWith('javascript:')).toBe(false);
        expect(destino.startsWith('data:')).toBe(false);
        expect(destino).toMatch(/^(https:\/\/|http:\/\/|mailto:|tel:)/);
      }
    }
  });
});

describe('Tamanho do HTML (S1 AC 15)', () => {
  const aspas = (n: number) => '"'.repeat(n);
  // Os campos de texto cheios de `"` (vira `&quot;`, o maior escape); os endereços no limite, com uma
  // busca de verdade (`&` vira `&amp;`).
  const W = (n: number) => 'W'.repeat(n);
  const CHEIO: Campos = {
    nome: aspas(60),
    cargo: aspas(60),
    empresa: aspas(60),
    frase: aspas(100),
    endereco: aspas(120),
    whatsapp: '11987654321',
    telefone: '1134567890',
    email: W(88) + '@exemplo.com',
    site: 'a.co/?a=1&b=2&' + W(86),
    instagram: 'https://instagram.com/' + W(30),
    facebook: 'facebook.com/' + W(87),
    linkedin: 'linkedin.com/in/' + W(84),
    tiktok: '@' + W(24),
    youtube: 'youtube.com/@' + W(87),
    imagemUrl: 'https://a.co/logo.png?w=80&h=80&fit=crop&q=90&' + W(454),
  };

  it('os campos do pior caso estão no limite', () => {
    expect(CHEIO.site).toHaveLength(100);
    expect(CHEIO.email).toHaveLength(100);
    expect(CHEIO.facebook).toHaveLength(100);
    expect(CHEIO.linkedin).toHaveLength(100);
    expect(CHEIO.youtube).toHaveLength(100);
    expect(CHEIO.imagemUrl).toHaveLength(500);
  });

  it.each(COMBINACOES)('[C41] $modelo com $imagem tem no máximo 10.000 caracteres', (escolha) => {
    const html = assinaturaDosCampos(CHEIO, aparencia(escolha));
    const raiz = dom(html);
    // Nada de fora: o pior caso só vale se todos os campos entraram.
    expect(raiz.querySelectorAll('img[width="20"]')).toHaveLength(6);
    expect(html).toContain('mailto:');
    expect(html).toContain('tel:');
    if (escolha.modelo !== 'compacto' && escolha.imagem === 'internet') expect(raiz.querySelector('img[width="80"]')).not.toBeNull();
    expect(html.length).toBeLessThanOrEqual(10000);
  });

  it('[C41] o texto além do limite é cortado e não passa dos 10.000', () => {
    const longo: Campos = Object.fromEntries(NOMES_DOS_CAMPOS.map((c) => [c, CHEIO[c] + aspas(5000)])) as Campos;
    for (const escolha of COMBINACOES) {
      expect(assinaturaDosCampos(longo, aparencia(escolha)).length).toBeLessThanOrEqual(10000);
    }
  });
});
