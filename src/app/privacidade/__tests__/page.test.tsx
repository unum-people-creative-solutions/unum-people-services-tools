import { render, screen } from '@testing-library/react';
import PrivacyPage, { metadata } from '../page';
import { metadata as metadataDoLayout } from '../../layout';
import { describe, it, expect, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('next/font/google', () => ({
  Poppins: () => ({ variable: '', className: '' }),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/privacidade',
}));

const textoDaPagina = () => document.body.textContent ?? '';

describe('Política de Privacidade', () => {
  it('mostra o título e a data da nova versão', () => {
    render(<PrivacyPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Política de Privacidade' })).toBeInTheDocument();
    expect(screen.getByText('Última atualização: 25 de novembro de 2026')).toBeInTheDocument();
  });

  it('tem as cinco seções do texto aprovado', () => {
    render(<PrivacyPage />);
    for (const titulo of [
      'Em poucas palavras',
      'O que fica guardado no seu aparelho',
      'O que contamos',
      'O que a hospedagem registra',
      'Seus direitos',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: titulo })).toBeInTheDocument();
    }
  });

  it('diz só o que o site faz hoje', () => {
    render(<PrivacyPage />);
    const texto = textoDaPagina();
    expect(texto).toContain(
      'As ferramentas da Unum People funcionam no seu navegador. O que você digita nas ferramentas fica guardado neste aparelho e não é enviado para nós.',
    );
    expect(texto).toContain('Este site não tem anúncios e não usa cookies de rastreamento.');
    expect(texto).toContain('Para você não perder o que já preencheu, algumas ferramentas guardam os dados no próprio navegador:');
    expect(screen.getByText('os serviços que você cadastra em "Quais serviços compensam";')).toBeInTheDocument();
    expect(
      screen.getByText(
        'o último QR code que você criou, com o que digitou (inclusive a chave Pix). O logo não fica guardado. Para apagar, use o botão "Apagar o que eu digitei" no gerador;',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'o último link do WhatsApp que você criou, com o número e a mensagem. Para apagar, use o botão "Apagar o que eu digitei" no gerador de link;',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('os custos e valores do simulador de preço.')).toBeInTheDocument();
    expect(texto).toContain('A calculadora de anúncios não guarda nada: ao fechar a página, os números somem.');
    expect(texto).toContain(
      'Esses dados ficam só neste aparelho e neste navegador. Para apagar, limpe os dados de navegação do seu navegador.',
    );
    expect(texto).toContain('Netlify');
    expect(texto).toContain(
      'Não usamos esses registros para identificar você nem para publicidade.',
    );
    expect(texto).toContain('Pela Lei Geral de Proteção de Dados (LGPD), você pode pedir informação, correção ou exclusão de dados pessoais.');
    expect(texto).toContain('para os dados delas basta limpar os dados do navegador');
  });

  it('[C96] fala da assinatura de e-mail: o que fica guardado, o que contamos e a imagem da internet', () => {
    render(<PrivacyPage />);
    const guardado = screen.getByRole('heading', { level: 2, name: 'O que fica guardado no seu aparelho' }).closest('section') as HTMLElement;
    const itens = Array.from(guardado.querySelectorAll('li')).map((li) => li.textContent);
    expect(itens).toContain(
      'a última assinatura de e-mail que você montou, com o que digitou. Para apagar, use o botão "Apagar o que eu digitei" no gerador de assinatura;',
    );
    expect(textoDaPagina()).toContain('copia uma assinatura de e-mail');
    const contamos = screen.getByRole('heading', { level: 2, name: 'O que contamos' }).closest('section') as HTMLElement;
    expect(contamos.textContent).toContain('copia uma assinatura de e-mail');
    expect(guardado.textContent).toContain(
      'Se você usar uma imagem da internet na assinatura, o seu navegador a carrega do endereço que você informou.',
    );
  });

  it('conta o uso sem saber quem usou (R-MU-5)', () => {
    render(<PrivacyPage />);
    const texto = textoDaPagina();
    expect(texto).toContain('Contamos só quantas vezes as ferramentas são usadas, sem saber quem usou.');
    expect(texto).toContain(
      'Para saber se as ferramentas ajudam, contamos quantas vezes cada uma é aberta, usada até o resultado, quantas vezes alguém baixa, compartilha ou imprime um QR code, copia ou testa um link do WhatsApp, baixa ou compartilha um orçamento ou um recibo, copia uma assinatura de e-mail e quantas vezes alguém clica nos links para a Unum People. É só uma soma por dia: não guardamos quem foi, nem o seu endereço IP, nem o que você digitou nas ferramentas, e não usamos cookies.',
    );
  });

  it('liga o e-mail de contato', () => {
    render(<PrivacyPage />);
    expect(screen.getByRole('link', { name: 'contato@unumpeople.com.br' })).toHaveAttribute(
      'href',
      'mailto:contato@unumpeople.com.br',
    );
  });

  it('não fala mais de anúncios do Google, cookies de anúncio nem dados anônimos', () => {
    render(<PrivacyPage />);
    const texto = textoDaPagina();
    for (const proibido of ['AdSense', 'Anúncios e cookies', 'adssettings', 'aboutads', 'anônimos']) {
      expect(texto).not.toContain(proibido);
    }
    expect(document.querySelector('a[href*="google.com"]')).toBeNull();
  });
});

// Lacunas L1 e L2 do Verifier (23/11/2026): o texto aprovado pelo dono (spec §3)
// fica travado por inteiro, e a privacidade também não pode ter anúncio.
const TEXTO_APROVADO = [
  'Política de Privacidade',
  'Última atualização: 25 de novembro de 2026',
  'Em poucas palavras',
  'As ferramentas da Unum People funcionam no seu navegador. O que você digita nas ferramentas fica guardado neste aparelho e não é enviado para nós. Se você criar uma conta, o seu nome e o seu e-mail vão para a Unum People. Este site não tem anúncios e não usa cookies de rastreamento. Contamos só quantas vezes as ferramentas são usadas, sem saber quem usou.',
  'O que fica guardado no seu aparelho',
  'Para você não perder o que já preencheu, algumas ferramentas guardam os dados no próprio navegador:',
  'os serviços que você cadastra em "Quais serviços compensam";',
  'o último QR code que você criou, com o que digitou (inclusive a chave Pix). O logo não fica guardado. Para apagar, use o botão "Apagar o que eu digitei" no gerador;',
  'o último link do WhatsApp que você criou, com o número e a mensagem. Para apagar, use o botão "Apagar o que eu digitei" no gerador de link;',
  'a última assinatura de e-mail que você montou, com o que digitou. Para apagar, use o botão "Apagar o que eu digitei" no gerador de assinatura;',
  'os dados do seu negócio, com o logo, e o último orçamento que você montou, com os dados do cliente. Para apagar, use o botão "Apagar tudo deste aparelho" no gerador de orçamento;',
  'o último recibo que você fez, com os dados de quem pagou, a cidade e o nome de quem assina. A assinatura feita na tela não fica guardada. Para apagar, use o botão "Apagar tudo deste aparelho" no gerador de recibo;',
  'os custos e valores do simulador de preço.',
  'A calculadora de anúncios não guarda nada: ao fechar a página, os números somem.',
  'Esses dados ficam só neste aparelho e neste navegador. Para apagar, limpe os dados de navegação do seu navegador.',
  'Se você usar uma imagem da internet na assinatura, o seu navegador a carrega do endereço que você informou.',
  'Se você criar uma conta ou entrar, o login usa a conta da Unum People, a mesma dos outros produtos. O Tools guarda neste aparelho só o seu e-mail, o token do login e a conta escolhida. O botão "Sair" apaga esses dados do aparelho.',
  'Para criar a conta, a página de cadastro envia à Unum People o seu nome, o seu e-mail e o aceite dos termos de uso. Ela também carrega o Turnstile, da Cloudflare, que confere o navegador para saber que você não é um robô.',
  'O que contamos',
  'Para saber se as ferramentas ajudam, contamos quantas vezes cada uma é aberta, usada até o resultado, quantas vezes alguém baixa, compartilha ou imprime um QR code, copia ou testa um link do WhatsApp, baixa ou compartilha um orçamento ou um recibo, copia uma assinatura de e-mail e quantas vezes alguém clica nos links para a Unum People. É só uma soma por dia: não guardamos quem foi, nem o seu endereço IP, nem o que você digitou nas ferramentas, e não usamos cookies.',
  'O que a hospedagem registra',
  'Como qualquer site, a empresa que hospeda estas páginas (Netlify) registra dados técnicos de acesso, como endereço IP, navegador e página visitada, para manter o site no ar e seguro. Não usamos esses registros para identificar você nem para publicidade.',
  'Seus direitos',
  'Pela Lei Geral de Proteção de Dados (LGPD), você pode pedir informação, correção ou exclusão de dados pessoais. Como as ferramentas não enviam o que você digita, para os dados delas basta limpar os dados do navegador. Para o nome e o e-mail da sua conta, ou para qualquer dúvida, escreva para contato@unumpeople.com.br.',
];

describe('Política de Privacidade — texto aprovado por inteiro', () => {
  it('o conteúdo principal é exatamente o texto aprovado, na ordem', () => {
    render(<PrivacyPage />);
    const main = document.querySelector('main') as HTMLElement;
    const blocos = Array.from(main.querySelectorAll('h1, h2, p, li'))
      .map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    expect(blocos).toEqual(TEXTO_APROVADO);
  });

  it('não tem anúncio', () => {
    const { container } = render(<PrivacyPage />);
    expect(container.querySelectorAll('ins').length).toBe(0);
    expect(container.innerHTML).not.toMatch(/adsbygoogle|googlesyndication|ca-pub-/);
  });
});

describe('Política de Privacidade', () => {
  it('diz que o login usa a conta da Unum People', () => {
    render(<PrivacyPage />);
    expect(textoDaPagina()).toContain('conta da Unum People');
    expect(textoDaPagina()).toMatch(/login[^.]*conta da Unum People/);
  });

  it('diz que guarda no aparelho só o e-mail, o token do login e a conta escolhida', () => {
    render(<PrivacyPage />);
    expect(textoDaPagina()).toContain('guarda neste aparelho só o seu e-mail, o token do login e a conta escolhida');
  });

  it('diz que Sair apaga esses dados', () => {
    render(<PrivacyPage />);
    expect(textoDaPagina()).toMatch(/"Sair" apaga esses dados/);
  });

  it('diz que o cadastro envia nome, e-mail e aceite à Unum People e usa o Turnstile da Cloudflare', () => {
    render(<PrivacyPage />);
    const texto = textoDaPagina();
    expect(texto).toContain('Se você criar uma conta, o seu nome e o seu e-mail vão para a Unum People.');
    expect(texto).toContain(
      'a página de cadastro envia à Unum People o seu nome, o seu e-mail e o aceite dos termos de uso',
    );
    expect(texto).toMatch(/Turnstile, da Cloudflare/);
  });

  it('as frases de que nada é enviado valem só para as ferramentas', () => {
    render(<PrivacyPage />);
    const texto = textoDaPagina();
    expect(texto).toContain('O que você digita nas ferramentas fica guardado neste aparelho e não é enviado para nós.');
    expect(texto).toContain('nem o que você digitou nas ferramentas, e não usamos cookies.');
    expect(texto).toContain('Como as ferramentas não enviam o que você digita, para os dados delas basta limpar');
    for (const absoluta of [
      'O que você digita fica guardado neste aparelho',
      'nem o que você digitou, e',
      'quase sempre basta limpar',
    ]) {
      expect(texto).not.toContain(absoluta);
    }
  });
});

const tituloComposto = () => {
  const { title } = metadata as { title: string | { absolute?: string } };
  const modelo = (metadataDoLayout.title as { template: string }).template;
  if (typeof title !== 'string') throw new Error('o título da página deve ser texto simples, sem absolute');
  return modelo.replace('%s', title);
};

describe('Política de Privacidade — título e descrição da página', () => {
  it('compõe o título da aba com o modelo do layout raiz', () => {
    expect(tituloComposto()).toBe('Política de Privacidade | Unum People Tools');
  });

  it('diz Unum People uma única vez no título composto', () => {
    const composto = tituloComposto();
    expect(composto.match(/Unum People/g)).toHaveLength(1);
    expect(composto).not.toBe('Política de Privacidade | Unum People | Unum People Tools');
  });

  it('mantém a descrição da LGPD', () => {
    expect(metadata.description).toBe('Transparência e proteção de dados de acordo com a LGPD.');
  });
});
