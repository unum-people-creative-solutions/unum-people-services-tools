import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AssinaturaView from '../AssinaturaView';
import { CORES_DO_QR } from '@/utils/qr/desenho';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const CHAVE = 'tools-assinatura-email:v1';

const campo = (rotulo: string) => screen.getByLabelText(rotulo) as HTMLInputElement;
const digitar = (rotulo: string, valor: string) => fireEvent.change(campo(rotulo), { target: { value: valor } });
const sair = (rotulo: string) => fireEvent.blur(campo(rotulo));
const escolher = (nome: string) => fireEvent.click(screen.getByRole('radio', { name: nome }));
const assinatura = () => screen.queryByTestId('assinatura');
const htmlDaPrevia = () => assinatura()?.innerHTML ?? '';
const botao = (nome: string) => screen.getByRole('button', { name: nome });

const ANA: [string, string][] = [
  ['Nome', 'Ana Souza'],
  ['Cargo ou profissão (opcional)', 'Confeiteira'],
  ['Empresa ou negócio (opcional)', 'Doces da Ana'],
  ['Frase (opcional)', 'Encomendas com 2 dias de antecedência.'],
  ['WhatsApp (opcional)', '(11) 98765-4321'],
  ['E-mail (opcional)', 'contato@docesdaana.com.br'],
  ['Site ou página (opcional)', 'unumbio.app/docesdaana'],
  ['Endereço (opcional)', 'Rua das Flores, 120 - Centro, Campinas - SP'],
  ['Instagram', '@docesdaana'],
];
const preencherAna = () => ANA.forEach(([rotulo, valor]) => digitar(rotulo, valor));

let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  window.localStorage.clear();
  writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('A página vazia (S1 AC 1)', () => {
  it('[C1] título, frase, os quatro blocos, a prévia vazia e os botões de cópia desabilitados', () => {
    render(<AssinaturaView />);
    expect(screen.getByRole('heading', { level: 1, name: 'Gerador de assinatura de e-mail' })).toBeInTheDocument();
    expect(
      screen.getByText('Monte a sua, copie e cole no Gmail, no Outlook ou no Apple Mail. Grátis, sem cadastro e sem anúncio.'),
    ).toBeInTheDocument();
    for (const bloco of ['Quem é você', 'Como falar com você', 'Redes sociais (opcional)', 'Aparência']) {
      expect(screen.getByRole('heading', { level: 2, name: bloco })).toBeInTheDocument();
    }
    expect(screen.getByText('Sua assinatura aparece aqui. Comece pelo seu nome.')).toBeInTheDocument();
    expect(assinatura()).toBeNull();
    expect(botao('Copiar assinatura')).toBeDisabled();
    expect(botao('Copiar código HTML')).toBeDisabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
  });

  it('[C99] o link "Todas as ferramentas" do topo leva a /', () => {
    render(<AssinaturaView />);
    expect(screen.getByRole('link', { name: 'Todas as ferramentas' })).toHaveAttribute('href', '/');
  });
});

describe('Os campos (S1 AC 2 a 4)', () => {
  const blocoDe = (titulo: string) => screen.getByRole('heading', { level: 2, name: titulo }).closest('section') as HTMLElement;

  it.each([
    ['Nome', 60],
    ['Cargo ou profissão (opcional)', 60],
    ['Empresa ou negócio (opcional)', 60],
    ['Frase (opcional)', 100],
  ])('[C3] "Quem é você" tem %s com até %i caracteres', (rotulo, limite) => {
    render(<AssinaturaView />);
    const entrada = within(blocoDe('Quem é você')).getByLabelText(rotulo);
    expect(entrada).toHaveAttribute('maxLength', String(limite));
  });

  it.each([
    ['WhatsApp (opcional)', null],
    ['Telefone fixo (opcional)', null],
    ['E-mail (opcional)', 100],
    ['Site ou página (opcional)', 100],
    ['Endereço (opcional)', 120],
  ])('[C4] "Como falar com você" tem %s', (rotulo, limite) => {
    render(<AssinaturaView />);
    const entrada = within(blocoDe('Como falar com você')).getByLabelText(rotulo);
    if (limite !== null) expect(entrada).toHaveAttribute('maxLength', String(limite));
  });

  it('[C5] "Redes sociais (opcional)" mostra o Instagram e "Outras redes" fechado, que abre ao clique', () => {
    render(<AssinaturaView />);
    const bloco = blocoDe('Redes sociais (opcional)');
    expect(within(bloco).getByLabelText('Instagram')).toBeInTheDocument();
    const outras = within(bloco).getByText('Outras redes').closest('details') as HTMLDetailsElement;
    expect(outras.open).toBe(false);
    expect(within(bloco).getByLabelText('Instagram').closest('details')).toBeNull();
    fireEvent.click(within(outras).getByText('Outras redes'));
    expect(outras.open).toBe(true);
    for (const rede of ['Facebook', 'LinkedIn', 'TikTok', 'YouTube']) {
      const entrada = within(outras).getByLabelText(rede);
      expect(entrada).toHaveAttribute('maxLength', '100');
    }
  });

  const guardar = (campos: Record<string, string>) =>
    window.localStorage.setItem(
      CHAVE,
      JSON.stringify({ campos: { nome: 'Ana Souza', ...campos }, modelo: 'classico', cor: '#0a1c82', imagem: 'iniciais' }),
    );
  const outrasRedes = () => screen.getByText('Outras redes').closest('details') as HTMLDetailsElement;

  it.each([
    ['facebook', 'facebook.com/docesdaana'],
    ['linkedin', 'linkedin.com/in/anasouza'],
    ['tiktok', '@docesdaana'],
    ['youtube', 'youtube.com/@docesdaana'],
  ])('[C6] "Outras redes" abre sozinho quando o aparelho devolve %s preenchido', (rede, valor) => {
    guardar({ [rede]: valor });
    render(<AssinaturaView />);
    expect(outrasRedes().open).toBe(true);
  });

  it('[C6] "Outras redes" fica fechado quando só o Instagram vem preenchido', () => {
    guardar({ instagram: '@docesdaana' });
    render(<AssinaturaView />);
    expect(campo('Instagram').value).toBe('@docesdaana');
    expect(outrasRedes().open).toBe(false);
  });

  // Digitar letra por letra no campo com o foco, como a pessoa faz.
  const escreverNo = (rotulo: string, ...valores: string[]) => {
    campo(rotulo).focus();
    for (const valor of valores) {
      digitar(rotulo, valor);
      expect(outrasRedes().open).toBe(true);
      expect(document.activeElement).toBe(campo(rotulo));
    }
  };

  it.each([
    ['facebook', 'Facebook', 'LinkedIn', 'facebook.com/docesdaana'],
    ['linkedin', 'LinkedIn', 'TikTok', 'linkedin.com/in/anasouza'],
    ['tiktok', 'TikTok', 'YouTube', '@docesdaana'],
    ['youtube', 'YouTube', 'Facebook', 'youtube.com/@docesdaana'],
  ])(
    '[C6] aberto porque o aparelho devolveu %s, continua aberto quando a pessoa apaga %s e digita em %s',
    (rede, rotulo, outra, valor) => {
      guardar({ [rede]: valor });
      render(<AssinaturaView />);
      expect(outrasRedes().open).toBe(true);
      escreverNo(rotulo, valor.slice(0, -1), '');
      escreverNo(outra, 'l', 'li', 'lin');
      expect(outrasRedes().open).toBe(true);
    },
  );

  it.each(['pelo clique', 'pelo aparelho'])(
    '[C102] aberto %s, escrever, trocar e apagar cada uma das quatro e digitar noutra não o fecha, e o foco fica no campo',
    (como) => {
      if (como === 'pelo aparelho') guardar({ youtube: 'youtube.com/@docesdaana' });
      render(<AssinaturaView />);
      if (como === 'pelo clique') fireEvent.click(screen.getByText('Outras redes'));
      expect(outrasRedes().open).toBe(true);
      if (como === 'pelo aparelho') escreverNo('YouTube', '');
      for (const rotulo of ['Facebook', 'LinkedIn', 'TikTok', 'YouTube']) {
        escreverNo(rotulo, 'f', 'fb', 'f', '');
      }
      escreverNo('LinkedIn', 'l');
      expect(outrasRedes().open).toBe(true);
      expect(document.activeElement).toBe(campo('LinkedIn'));
    },
  );

  it('[C102] fechado pela pessoa, continua fechado quando ela digita no Instagram', () => {
    guardar({ facebook: 'facebook.com/docesdaana' });
    render(<AssinaturaView />);
    fireEvent.click(screen.getByText('Outras redes'));
    expect(outrasRedes().open).toBe(false);
    digitar('Instagram', '@docesdaana');
    expect(outrasRedes().open).toBe(false);
  });
});

describe('A prévia muda enquanto a pessoa digita (S1 AC 5)', () => {
  it.each([
    ['Nome', 'Ana Souza', 'Ana Souza'],
    ['Cargo ou profissão (opcional)', 'Confeiteira', 'Confeiteira'],
    ['Empresa ou negócio (opcional)', 'Doces da Ana', 'Doces da Ana'],
    ['Frase (opcional)', 'Encomendas com 2 dias.', 'Encomendas com 2 dias.'],
    ['WhatsApp (opcional)', '11 98765-4321', 'https://wa.me/5511987654321'],
    ['Telefone fixo (opcional)', '1134567890', 'tel:+551134567890'],
    ['E-mail (opcional)', 'contato@docesdaana.com.br', 'mailto:contato@docesdaana.com.br'],
    ['Site ou página (opcional)', 'unumbio.app/docesdaana', 'https://unumbio.app/docesdaana'],
    ['Endereço (opcional)', 'Rua das Flores, 120', 'Rua das Flores, 120'],
    ['Instagram', '@docesdaana', 'https://instagram.com/docesdaana'],
    ['Facebook', 'facebook.com/docesdaana', 'https://facebook.com/docesdaana'],
    ['LinkedIn', 'linkedin.com/in/anasouza', 'https://linkedin.com/in/anasouza'],
    ['TikTok', '@docesdaana', 'https://www.tiktok.com/@docesdaana'],
    ['YouTube', 'youtube.com/@docesdaana', 'https://youtube.com/@docesdaana'],
    ['Endereço da imagem', 'https://docesdaana.com.br/logo.png', 'https://docesdaana.com.br/logo.png'],
  ])('[C7] digitar em %s entra na assinatura da prévia', (rotulo, valor, esperado) => {
    render(<AssinaturaView />);
    if (rotulo !== 'Nome') digitar('Nome', 'Maria');
    if (rotulo === 'Endereço da imagem') escolher('Imagem da internet');
    expect(htmlDaPrevia()).not.toContain(esperado);
    digitar(rotulo, valor);
    expect(htmlDaPrevia()).toContain(esperado);
  });

  it('[C8] com o nome, a prévia mostra o título e o e-mail de exemplo antes da assinatura, e acompanha cada mudança', () => {
    render(<AssinaturaView />);
    expect(screen.queryByRole('heading', { name: 'Sua assinatura está pronta' })).not.toBeInTheDocument();
    digitar('Nome', 'Ana Souza');
    expect(screen.getByRole('heading', { level: 2, name: 'Sua assinatura está pronta' })).toBeInTheDocument();
    expect(screen.queryByText('Sua assinatura aparece aqui. Comece pelo seu nome.')).not.toBeInTheDocument();

    const textos = [
      'Para: marcos@exemplo.com.br',
      'Assunto: Orçamento',
      'Olá, Marcos! Segue o orçamento que combinamos.',
      'Abraço,',
    ].map((texto) => screen.getByText(texto));
    const sig = assinatura()!;
    for (const el of textos) {
      expect(el.compareDocumentPosition(sig) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(within(sig).getByText('Ana Souza')).toBeInTheDocument();

    digitar('Cargo ou profissão (opcional)', 'Confeiteira');
    expect(sig.textContent).toContain('Confeiteira');
    digitar('Cargo ou profissão (opcional)', 'Doceira');
    expect(assinatura()!.textContent).toContain('Doceira');
    expect(assinatura()!.textContent).not.toContain('Confeiteira');
    expect(screen.queryByRole('button', { name: /atualizar/i })).not.toBeInTheDocument();
  });
});

describe('A prévia é o HTML copiado (S1 AC 6)', () => {
  it.each([
    ['Clássico', 'classico'],
    ['Empilhado', 'empilhado'],
    ['Compacto', 'compacto'],
  ])('[C11] no modelo %s, "Copiar código HTML" copia o HTML que a prévia mostra', async (modelo) => {
    render(<AssinaturaView />);
    preencherAna();
    escolher(modelo);
    await act(async () => {
      fireEvent.click(botao('Copiar código HTML'));
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    const copiado = writeText.mock.calls[0][0] as string;
    expect(copiado.startsWith('<table cellpadding="0" cellspacing="0" border="0"')).toBe(true);
    // O mesmo texto passado pelo mesmo leitor de HTML dá o mesmo DOM da prévia, caractere a caractere.
    const lido = document.createElement('div');
    lido.innerHTML = copiado;
    expect(htmlDaPrevia()).toBe(lido.innerHTML);
    expect(htmlDaPrevia()).toContain('Ana Souza');
  });
});

describe('Erros dos campos (S1 AC 7 e 8)', () => {
  it('[C24] o erro aparece ao sair do campo, acompanha a digitação e a prévia segue com os outros campos', () => {
    render(<AssinaturaView />);
    digitar('Nome', 'Ana Souza');
    digitar('WhatsApp (opcional)', '11 98765-4321');
    digitar('E-mail (opcional)', 'contato@docesdaana');
    expect(campo('E-mail (opcional)')).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText('Confira o e-mail. Exemplo: contato@seunegocio.com.br')).not.toBeInTheDocument();

    sair('E-mail (opcional)');
    expect(campo('E-mail (opcional)')).toHaveAttribute('aria-invalid', 'true');
    expect(campo('E-mail (opcional)')).toHaveAccessibleDescription('Confira o e-mail. Exemplo: contato@seunegocio.com.br');
    // Embaixo do campo: o texto vem depois da entrada.
    const erro = screen.getByText('Confira o e-mail. Exemplo: contato@seunegocio.com.br');
    expect(campo('E-mail (opcional)').compareDocumentPosition(erro) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(htmlDaPrevia()).not.toContain('mailto:');
    expect(htmlDaPrevia()).toContain('Ana Souza');
    expect(htmlDaPrevia()).toContain('https://wa.me/5511987654321');

    digitar('E-mail (opcional)', 'contato@docesdaana.com.br');
    expect(campo('E-mail (opcional)')).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText('Confira o e-mail. Exemplo: contato@seunegocio.com.br')).not.toBeInTheDocument();
    expect(htmlDaPrevia()).toContain('mailto:contato@docesdaana.com.br');

    digitar('E-mail (opcional)', 'contato@');
    expect(campo('E-mail (opcional)')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Confira o e-mail. Exemplo: contato@seunegocio.com.br')).toBeInTheDocument();
  });

  it.each([
    ['WhatsApp (opcional)', '(11) 3456-7890', 'WhatsApp precisa de celular: DDD e 9 dígitos. Para fixo, use o campo Telefone fixo.'],
    ['Telefone fixo (opcional)', '123', 'Falta número. Digite o DDD e o número. Exemplo: (11) 98765-4321'],
    ['Site ou página (opcional)', 'seunegocio', 'Confira o endereço do site. Exemplo: seunegocio.com.br'],
    ['Instagram', 'instagram.com/', 'Digite o seu usuário do Instagram. Exemplo: @seunegocio'],
    ['Facebook', 'facebook.com', 'Cole o link da sua página no Facebook. Exemplo: facebook.com/seunegocio'],
    ['LinkedIn', 'linkedin.com', 'Cole o link do seu perfil no LinkedIn. Exemplo: linkedin.com/in/seunome'],
    ['TikTok', 'a', 'Digite o seu usuário do TikTok. Exemplo: @seunegocio'],
    ['YouTube', 'youtube.com', 'Cole o link do seu canal no YouTube. Exemplo: youtube.com/@seunegocio'],
  ])('[C24] %s inválido mostra o erro embaixo dele ao sair do campo', (rotulo, valor, mensagem) => {
    render(<AssinaturaView />);
    digitar('Nome', 'Ana Souza');
    digitar(rotulo, valor);
    expect(screen.queryByText(mensagem)).not.toBeInTheDocument();
    sair(rotulo);
    expect(campo(rotulo)).toHaveAccessibleDescription(mensagem);
    expect(htmlDaPrevia()).toContain('Ana Souza');
  });

  it('[C22] sair do nome vazio mostra "Digite o seu nome." e a prévia fica vazia', () => {
    render(<AssinaturaView />);
    sair('Nome');
    expect(campo('Nome')).toHaveAccessibleDescription('Digite o seu nome.');
    expect(assinatura()).toBeNull();
    digitar('Nome', 'Ana');
    expect(screen.queryByText('Digite o seu nome.')).not.toBeInTheDocument();
    digitar('Nome', '   ');
    expect(screen.getByText('Digite o seu nome.')).toBeInTheDocument();
    expect(assinatura()).toBeNull();
    expect(botao('Copiar código HTML')).toBeDisabled();
  });
});

describe('Modelo (S1 AC 9)', () => {
  it('[C26] Clássico, Empilhado e Compacto, com Clássico marcado, e cada um troca a prévia', () => {
    render(<AssinaturaView />);
    const grupo = screen.getByRole('group', { name: 'Modelo' });
    expect(within(grupo).getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Clássico' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Empilhado' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Compacto' })).not.toBeChecked();
    preencherAna();
    expect(assinatura()!.querySelector('td[style*="border-left:2px solid"]')).not.toBeNull();

    escolher('Empilhado');
    expect(screen.getByRole('radio', { name: 'Empilhado' })).toBeChecked();
    expect(assinatura()!.querySelector('td[style*="border-top:2px solid"]')).not.toBeNull();
    expect(assinatura()!.querySelector('td[style*="border-left:2px solid"]')).toBeNull();

    escolher('Compacto');
    expect(assinatura()!.querySelector('td[style*="border-"]')).toBeNull();
    expect(assinatura()!.querySelector('td[bgcolor]')).toBeNull();
    expect(assinatura()!.textContent).toContain(' | ');

    escolher('Clássico');
    expect(assinatura()!.querySelector('td[style*="border-left:2px solid"]')).not.toBeNull();
  });
});

describe('Cor (S1 AC 10)', () => {
  const CORES = [
    ...CORES_DO_QR.map((c) => [c.nome, c.hex] as const),
    ['Azul-petróleo', '#0e5e6f'] as const,
    ['Rosa', '#a3195b'] as const,
    ['Laranja', '#b23c00'] as const,
    ['Dourado', '#7a5a00'] as const,
  ];

  it('[C29] "Cor" tem as 12 opções com o nome acessível e Azul-marinho marcado', () => {
    render(<AssinaturaView />);
    const grupo = screen.getByRole('group', { name: 'Cor' });
    const opcoes = within(grupo).getAllByRole('radio') as HTMLInputElement[];
    expect(opcoes).toHaveLength(12);
    expect(CORES).toHaveLength(12);
    for (const [nome, hex] of CORES) {
      const opcao = within(grupo).getByRole('radio', { name: nome }) as HTMLInputElement;
      expect(opcao.value).toBe(hex);
    }
    expect(opcoes.filter((o) => o.checked).map((o) => o.value)).toEqual(['#0a1c82']);
    expect(within(grupo).getByRole('radio', { name: 'Azul-marinho' })).toBeChecked();
  });

  it.each(CORES)('[C30] escolher %s (%s) pinta o nome, os rótulos, o filete, as iniciais e os ícones', (nome, hex) => {
    render(<AssinaturaView />);
    preencherAna();
    fireEvent.click(within(screen.getByRole('group', { name: 'Cor' })).getByRole('radio', { name: nome }));
    const sig = assinatura()!;
    const span = (texto: string) => Array.from(sig.querySelectorAll('span')).find((s) => s.textContent === texto)!;
    expect(span('Ana Souza').getAttribute('style')).toContain(`color:${hex}`);
    expect(span('WhatsApp').getAttribute('style')).toContain(`color:${hex}`);
    expect(span('E-mail').getAttribute('style')).toContain(`color:${hex}`);
    expect(sig.querySelector('td[style*="border-left"]')!.getAttribute('style')).toContain(`border-left:2px solid ${hex}`);
    expect(sig.querySelector('td[bgcolor]')!.getAttribute('bgcolor')).toBe(hex);
    const icones = Array.from(sig.querySelectorAll('img'));
    expect(icones.length).toBe(2);
    for (const img of icones) expect(img.getAttribute('src')).toMatch(new RegExp(`-${hex.slice(1)}\\.png$`));
  });
});

describe('Imagem (S1 AC 11 e 12)', () => {
  const AJUDA = 'Cole o endereço de uma imagem que já está na internet, como o logo do seu site. Ele começa com https://.';
  const ERRO_IMAGEM = 'Não conseguimos abrir essa imagem. Confira se o endereço começa com https:// e abre só a imagem.';

  it('[C33] "Imagem" tem as três opções, com "Iniciais do nome" marcado; iniciais põem a célula e "Sem imagem" não põe nada', () => {
    render(<AssinaturaView />);
    const grupo = screen.getByRole('group', { name: 'Imagem' });
    expect(within(grupo).getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Iniciais do nome' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Imagem da internet' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Sem imagem' })).not.toBeChecked();
    preencherAna();
    expect(assinatura()!.querySelector('td[bgcolor]')?.textContent).toBe('AS');
    escolher('Sem imagem');
    expect(assinatura()!.querySelector('td[bgcolor]')).toBeNull();
    expect(Array.from(assinatura()!.querySelectorAll('img')).map((i) => i.getAttribute('width'))).toEqual(['20', '20']);
  });

  it('[C32] "Imagem da internet" mostra o campo com a ajuda e a prévia mostra a imagem a 80 px', () => {
    render(<AssinaturaView />);
    expect(screen.queryByLabelText('Endereço da imagem')).not.toBeInTheDocument();
    preencherAna();
    escolher('Imagem da internet');
    expect(campo('Endereço da imagem')).toHaveAttribute('maxLength', '500');
    expect(campo('Endereço da imagem')).toHaveAccessibleDescription(AJUDA);
    expect(screen.getByText(AJUDA)).toBeInTheDocument();
    digitar('Endereço da imagem', 'https://docesdaana.com.br/logo.png');
    const img = assinatura()!.querySelector('img[width="80"]')!;
    expect(img.getAttribute('src')).toBe('https://docesdaana.com.br/logo.png');
    escolher('Sem imagem');
    expect(screen.queryByLabelText('Endereço da imagem')).not.toBeInTheDocument();
    expect(assinatura()!.querySelector('img[width="80"]')).toBeNull();
    escolher('Iniciais do nome');
    expect(screen.queryByLabelText('Endereço da imagem')).not.toBeInTheDocument();
  });

  it.each(['http://meusite.com/logo.png', 'meusite.com/logo.png'])('[C35] %j mostra o erro e a assinatura sai sem imagem', (endereco) => {
    render(<AssinaturaView />);
    preencherAna();
    escolher('Imagem da internet');
    digitar('Endereço da imagem', endereco);
    sair('Endereço da imagem');
    expect(screen.getByText(ERRO_IMAGEM)).toBeInTheDocument();
    expect(campo('Endereço da imagem')).toHaveAttribute('aria-invalid', 'true');
    expect(assinatura()!.querySelector('img[width="80"]')).toBeNull();
    expect(htmlDaPrevia()).not.toContain('meusite.com');
  });

  it('[C36] a imagem https:// que não carrega mostra o erro, e a prévia e o HTML copiado saem sem ela', async () => {
    render(<AssinaturaView />);
    preencherAna();
    escolher('Imagem da internet');
    digitar('Endereço da imagem', 'https://meusite.com/nao-existe.png');
    const img = assinatura()!.querySelector('img[width="80"]')!;
    expect(img).not.toBeNull();
    expect(screen.queryByText(ERRO_IMAGEM)).not.toBeInTheDocument();
    fireEvent.error(img);
    expect(screen.getByText(ERRO_IMAGEM)).toBeInTheDocument();
    expect(assinatura()!.querySelector('img[width="80"]')).toBeNull();
    await act(async () => {
      fireEvent.click(botao('Copiar código HTML'));
    });
    expect(writeText.mock.calls[0][0]).not.toContain('nao-existe.png');
    expect(writeText.mock.calls[0][0]).toContain('Ana Souza');

    // Outro endereço é outra tentativa.
    digitar('Endereço da imagem', 'https://meusite.com/logo.png');
    expect(screen.queryByText(ERRO_IMAGEM)).not.toBeInTheDocument();
    expect(assinatura()!.querySelector('img[width="80"]')?.getAttribute('src')).toBe('https://meusite.com/logo.png');
  });
});

describe('Escapar o que a pessoa digita (S1 AC 14)', () => {
  it('[C38] <b>Ana</b> & "Cia" aparece literal na prévia, sem elemento novo', () => {
    render(<AssinaturaView />);
    digitar('Nome', '<b>Ana</b> & "Cia"');
    const sig = assinatura()!;
    expect(sig.querySelector('b')).toBeNull();
    expect(within(sig).getByText('<b>Ana</b> & "Cia"')).toBeInTheDocument();
  });
});

describe('Ordem da página (S1 AC 16)', () => {
  it('[C42] a prévia vem depois do formulário, com os dois botões de cópia na caixa dela', () => {
    render(<AssinaturaView />);
    const ultimoDoFormulario = screen.getByRole('radio', { name: 'Sem imagem' });
    const titulo = screen.getByRole('heading', { level: 2, name: 'Sua assinatura' });
    expect(ultimoDoFormulario.compareDocumentPosition(titulo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const caixa = titulo.closest('section') as HTMLElement;
    expect(within(caixa).getByRole('button', { name: 'Copiar assinatura' })).toBeInTheDocument();
    expect(within(caixa).getByRole('button', { name: 'Copiar código HTML' })).toBeInTheDocument();
    expect(within(caixa).getByText('Sua assinatura aparece aqui. Comece pelo seu nome.')).toBeInTheDocument();
    // Nenhum campo do formulário vem depois da prévia.
    const entradas = Array.from(document.querySelectorAll('input'));
    for (const entrada of entradas) {
      expect(entrada.compareDocumentPosition(titulo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    // Sem tabindex positivo: a ordem de tabulação é a do documento.
    expect(document.querySelectorAll('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])')).toHaveLength(0);
  });
});
