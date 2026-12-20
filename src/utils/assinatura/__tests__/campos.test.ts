import { describe, it, expect } from 'vitest';
import { CAMPOS_VAZIOS, validarCampos, type Campos } from '../campos';
import { assinaturaDosCampos } from '../html';
import { iniciais } from '../iniciais';
import { motivoDoNumero } from '../../whatsapp';

const PADRAO = { modelo: 'classico', cor: '#0a1c82', imagem: 'iniciais' } as const;

const com = (parte: Partial<Campos>): Campos => ({ ...CAMPOS_VAZIOS, nome: 'Ana Souza', ...parte });
const erroDe = (parte: Partial<Campos>) => validarCampos(com(parte)).erros;
const htmlDe = (parte: Partial<Campos>) => assinaturaDosCampos(com(parte), PADRAO);

const ERRO_WHATSAPP_FIXO = 'WhatsApp precisa de celular: DDD e 9 dígitos. Para fixo, use o campo Telefone fixo.';
const ERRO_EMAIL = 'Confira o e-mail. Exemplo: contato@seunegocio.com.br';
const ERRO_SITE = 'Confira o endereço do site. Exemplo: seunegocio.com.br';
const ERRO_INSTAGRAM = 'Digite o seu usuário do Instagram. Exemplo: @seunegocio';
const ERRO_TIKTOK = 'Digite o seu usuário do TikTok. Exemplo: @seunegocio';
const ERRO_FACEBOOK = 'Cole o link da sua página no Facebook. Exemplo: facebook.com/seunegocio';
const ERRO_LINKEDIN = 'Cole o link do seu perfil no LinkedIn. Exemplo: linkedin.com/in/seunome';
const ERRO_YOUTUBE = 'Cole o link do seu canal no YouTube. Exemplo: youtube.com/@seunegocio';

describe('WhatsApp (S1 AC 7)', () => {
  it('[C13] "11 98765-4321" vira o link do wa.me e o texto formatado', () => {
    const { dados, erros } = validarCampos(com({ whatsapp: '11 98765-4321' }));
    expect(erros.whatsapp).toBeUndefined();
    expect(dados.whatsapp).toEqual({ link: 'https://wa.me/5511987654321', texto: '(11) 98765-4321' });
    const html = htmlDe({ whatsapp: '11 98765-4321' });
    expect(html).toContain('href="https://wa.me/5511987654321"');
    expect(html).toContain('(11) 98765-4321');
  });

  it('[C13] um fixo válido dá o erro do WhatsApp e fica fora da assinatura', () => {
    expect(erroDe({ whatsapp: '(11) 3456-7890' }).whatsapp).toBe(ERRO_WHATSAPP_FIXO);
    const html = htmlDe({ whatsapp: '(11) 3456-7890' });
    expect(html).not.toContain('wa.me');
    expect(html).not.toContain('3456-7890');
    expect(html).not.toContain('WhatsApp');
  });

  it.each(['1198765', '11887654321', '0011987654321', '119876543210'])(
    '[C13] outro número inválido (%s) mostra o texto de motivoDoNumero e fica fora',
    (numero) => {
      const esperado = motivoDoNumero(numero);
      expect(esperado).not.toBeNull();
      expect(erroDe({ whatsapp: numero }).whatsapp).toBe(esperado);
      expect(htmlDe({ whatsapp: numero })).not.toContain('wa.me');
    },
  );
});

describe('Telefone fixo (S1 AC 7)', () => {
  it('[C14] "1134567890" vira tel:+551134567890 e "(11) 3456-7890"', () => {
    const { dados, erros } = validarCampos(com({ telefone: '1134567890' }));
    expect(erros.telefone).toBeUndefined();
    expect(dados.telefone).toEqual({ link: 'tel:+551134567890', texto: '(11) 3456-7890' });
    const html = htmlDe({ telefone: '1134567890' });
    expect(html).toContain('href="tel:+551134567890"');
    expect(html).toContain('(11) 3456-7890');
  });

  it('[C14] "123" mostra o texto de motivoDoNumero e fica fora', () => {
    expect(erroDe({ telefone: '123' }).telefone).toBe(motivoDoNumero('123'));
    expect(erroDe({ telefone: '123' }).telefone).toBe('Falta número. Digite o DDD e o número. Exemplo: (11) 98765-4321');
    const html = htmlDe({ telefone: '123' });
    expect(html).not.toContain('tel:');
    expect(html).not.toContain('Telefone');
  });
});

describe('E-mail (S1 AC 7)', () => {
  it('[C15] "contato@docesdaana.com.br" é aceito', () => {
    const { dados, erros } = validarCampos(com({ email: 'contato@docesdaana.com.br' }));
    expect(erros.email).toBeUndefined();
    expect(dados.email).toBe('contato@docesdaana.com.br');
    expect(htmlDe({ email: 'contato@docesdaana.com.br' })).toContain('href="mailto:contato@docesdaana.com.br"');
  });

  it.each(['contato@docesdaana', 'contato docesdaana.com.br', 'a@@b.com'])('[C15] %j dá o erro e fica fora', (email) => {
    expect(erroDe({ email }).email).toBe(ERRO_EMAIL);
    const html = htmlDe({ email });
    expect(html).not.toContain('mailto:');
    expect(html).not.toContain('E-mail');
  });
});

describe('Site ou página (S1 AC 7)', () => {
  it('[C16] "unumbio.app/docesdaana" ganha https:// no link e fica sem protocolo no texto', () => {
    const { dados, erros } = validarCampos(com({ site: 'unumbio.app/docesdaana' }));
    expect(erros.site).toBeUndefined();
    expect(dados.site).toEqual({ link: 'https://unumbio.app/docesdaana', texto: 'unumbio.app/docesdaana' });
    expect(htmlDe({ site: 'unumbio.app/docesdaana' })).toContain('href="https://unumbio.app/docesdaana"');
  });

  it('[C16] "https://seunegocio.com.br/" mostra "seunegocio.com.br", sem https:// nem / no fim', () => {
    const { dados } = validarCampos(com({ site: 'https://seunegocio.com.br/' }));
    expect(dados.site?.texto).toBe('seunegocio.com.br');
    expect(htmlDe({ site: 'https://seunegocio.com.br/' })).toContain('>seunegocio.com.br</a>');
  });

  it.each(['seunegocio', 'meu site.com'])('[C16] %j dá o erro e fica fora', (site) => {
    expect(erroDe({ site }).site).toBe(ERRO_SITE);
    expect(htmlDe({ site })).not.toContain('Site');
  });
});

describe('Instagram (S1 AC 7)', () => {
  it.each(['@docesdaana', 'docesdaana', 'https://www.instagram.com/docesdaana/'])('[C17] %j vira https://instagram.com/docesdaana', (instagram) => {
    const { dados, erros } = validarCampos(com({ instagram }));
    expect(erros.instagram).toBeUndefined();
    expect(dados.instagram).toBe('https://instagram.com/docesdaana');
    expect(htmlDe({ instagram })).toContain('href="https://instagram.com/docesdaana"');
  });

  it.each(['instagram.com/', 'a'.repeat(31)])('[C17] %j dá o erro e fica fora', (instagram) => {
    expect(erroDe({ instagram }).instagram).toBe(ERRO_INSTAGRAM);
    expect(htmlDe({ instagram })).not.toContain('alt="Instagram"');
  });

  it.each(['a', 'a1._'.repeat(7) + 'z9'])('[C17] o usuário %j (1 e 30 caracteres de letras, números, . e _) é aceito', (usuario) => {
    expect(usuario.length === 1 || usuario.length === 30).toBe(true);
    const { dados, erros } = validarCampos(com({ instagram: usuario }));
    expect(erros.instagram).toBeUndefined();
    expect(dados.instagram).toBe(`https://instagram.com/${usuario}`);
  });
});

describe('TikTok (S1 AC 7)', () => {
  it.each(['@docesdaana', 'https://www.tiktok.com/@docesdaana'])('[C18] %j vira https://www.tiktok.com/@docesdaana', (tiktok) => {
    const { dados, erros } = validarCampos(com({ tiktok }));
    expect(erros.tiktok).toBeUndefined();
    expect(dados.tiktok).toBe('https://www.tiktok.com/@docesdaana');
    expect(htmlDe({ tiktok })).toContain('href="https://www.tiktok.com/@docesdaana"');
  });

  it.each(['a', 'b'.repeat(25)])('[C18] o usuário %j (1 e 25 caracteres) dá o erro e fica fora', (tiktok) => {
    expect(erroDe({ tiktok }).tiktok).toBe(ERRO_TIKTOK);
    expect(htmlDe({ tiktok })).not.toContain('alt="TikTok"');
  });

  it.each(['ab', 'c'.repeat(24)])('[C18] o usuário %j (2 e 24 caracteres) é aceito', (tiktok) => {
    const { dados, erros } = validarCampos(com({ tiktok }));
    expect(erros.tiktok).toBeUndefined();
    expect(dados.tiktok).toBe(`https://www.tiktok.com/@${tiktok}`);
  });
});

describe.each([
  {
    rede: 'facebook' as const,
    erro: ERRO_FACEBOOK,
    alt: 'Facebook',
    aceitos: ['facebook.com/docesdaana', 'www.facebook.com/docesdaana', 'm.facebook.com/docesdaana', 'fb.com/docesdaana'],
    recusados: ['facebook.com', 'facebook.com.exemplo.com/x', 'meufacebook.com/x'],
    check: 'C19',
  },
  {
    rede: 'linkedin' as const,
    erro: ERRO_LINKEDIN,
    alt: 'LinkedIn',
    aceitos: ['linkedin.com/in/anasouza', 'www.linkedin.com/in/anasouza', 'br.linkedin.com/in/anasouza'],
    recusados: ['linkedin.com', 'linkedin.com.exemplo.com/in/x', 'meulinkedin.com/in/x'],
    check: 'C20',
  },
  {
    rede: 'youtube' as const,
    erro: ERRO_YOUTUBE,
    alt: 'YouTube',
    aceitos: ['youtube.com/@docesdaana', 'www.youtube.com/@docesdaana', 'm.youtube.com/@docesdaana', 'youtu.be/abc123'],
    recusados: ['youtube.com', 'youtube.com.exemplo.com/@x', 'meuyoutube.com/@x'],
    check: 'C21',
  },
])('$alt (S1 AC 7)', ({ rede, erro, alt, aceitos, recusados, check }) => {
  it.each(aceitos)(`[${check}] o link %j, com caminho, é aceito`, (valor) => {
    const { dados, erros } = validarCampos(com({ [rede]: valor }));
    expect(erros[rede]).toBeUndefined();
    expect(dados[rede]).toBe(`https://${valor}`);
    expect(htmlDe({ [rede]: valor })).toContain(`href="https://${valor}"`);
  });

  it.each(aceitos)(`[${check}] o link %j com https:// também é aceito`, (valor) => {
    expect(validarCampos(com({ [rede]: `https://${valor}` })).dados[rede]).toBe(`https://${valor}`);
  });

  it.each(recusados)(`[${check}] %j dá o erro e fica fora`, (valor) => {
    expect(erroDe({ [rede]: valor })[rede]).toBe(erro);
    expect(htmlDe({ [rede]: valor })).not.toContain(`alt="${alt}"`);
  });
});

describe('Nome (S1 AC 7)', () => {
  it.each(['', '   '])('[C22] o nome %j dá "Digite o seu nome." e a assinatura não existe', (nome) => {
    expect(validarCampos({ ...CAMPOS_VAZIOS, nome }).erros.nome).toBe('Digite o seu nome.');
    expect(assinaturaDosCampos({ ...CAMPOS_VAZIOS, nome, cargo: 'Confeiteira', whatsapp: '11987654321' }, PADRAO)).toBe('');
  });
});

describe('Campos opcionais vazios (S1 AC 7)', () => {
  it('[C23] só com o nome não há erro e a assinatura sai só com o nome', () => {
    expect(validarCampos(com({})).erros).toEqual({});
    for (const imagem of ['iniciais', 'nenhuma', 'internet'] as const) {
      const html = assinaturaDosCampos(com({}), { ...PADRAO, imagem });
      const doc = new DOMParser().parseFromString(html, 'text/html');
      expect(doc.body.textContent).toBe(imagem === 'iniciais' ? 'ASAna Souza' : 'Ana Souza');
      expect(doc.querySelectorAll('a, img')).toHaveLength(0);
    }
  });
});

describe('Iniciais (S1 AC 11)', () => {
  it.each([
    ['Ana Souza', 'AS'],
    ['Ana Paula de Souza', 'AS'],
    ['ana', 'A'],
    ['  Édson   Arantes ', 'ÉA'],
  ])('[C31] %j dá %j', (nome, esperado) => {
    expect(iniciais(nome)).toBe(esperado);
  });
});
