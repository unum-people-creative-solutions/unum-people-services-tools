import { render, screen, fireEvent, act, renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Page, { metadata } from '../page';
import { useMedicao, type Ferramenta } from '@/hooks/useMedicao';
import { desligarMedicao, enviados, ligarMedicao, URL_USO } from '@/test/medicao';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const CHAVE = 'tools-assinatura-email:v1';
const FERRAMENTA = 'assinatura-email';
const CONVITE = 'https://unumpeople.app/?utm_source=tools&utm_medium=convite&utm_campaign=assinatura-email';

const digitar = (rotulo: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const escolher = (nome: string) => fireEvent.click(screen.getByRole('radio', { name: nome }));
const clicar = (nome: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: nome }));
  });
const eventos = (sendBeacon: ReturnType<typeof ligarMedicao>) => enviados(sendBeacon).map((x) => x.e);
const semNavegar = (el: HTMLElement) => el.addEventListener('click', (e) => e.preventDefault());
const guardar = (campos: Record<string, string>) =>
  window.localStorage.setItem(
    CHAVE,
    JSON.stringify({ campos, modelo: 'classico', cor: '#0a1c82', imagem: 'iniciais' }),
  );

let sendBeacon: ReturnType<typeof ligarMedicao>;

beforeEach(() => {
  window.localStorage.clear();
  sendBeacon = ligarMedicao();
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(() => Promise.resolve()) },
  });
});
afterEach(() => {
  desligarMedicao();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('A página como ferramenta do Tools (S4 AC 2, 5, 6)', () => {
  it('[C83] exporta o título absoluto e a descrição do plano', () => {
    expect(metadata.title).toEqual({
      absolute: 'Gerador de assinatura de e-mail grátis, para Gmail e Outlook | Unum People Tools',
    });
    expect(metadata.description).toBe(
      'Crie grátis sua assinatura de e-mail com nome, WhatsApp, redes e a cor do seu negócio. Copie e cole no Gmail, Outlook ou Apple Mail. Sem cadastro.',
    );
  });

  it('[C85] a página traz o recolhível "Como usar a sua assinatura", fechado, com o guia dentro', () => {
    render(<Page />);
    const detalhes = screen.getByText('Como usar a sua assinatura').closest('details') as HTMLDetailsElement;
    expect(detalhes.open).toBe(false);
    expect(detalhes.querySelector('summary')).toHaveTextContent('Como usar a sua assinatura');
    expect(detalhes).toHaveTextContent('Uma boa assinatura');
    expect(detalhes).toHaveTextContent('Se a imagem ou os ícones não aparecerem');
    expect(detalhes).toHaveTextContent('Meus dados vão para a Unum?');
  });

  it('[C87] termina com o convite e o link "Criar minha página" para o destino do plano', () => {
    render(<Page />);
    const link = screen.getByRole('link', { name: 'Criar minha página' });
    expect(link).toHaveAttribute('href', CONVITE);
    const convite = link.closest('p') as HTMLElement;
    expect(convite).toHaveTextContent('Quer pôr na assinatura o link de uma página do seu negócio? Crie a sua.');
    // É o último bloco do conteúdo da página.
    const principal = document.querySelector('main') as HTMLElement;
    expect(principal.lastElementChild).toBe(convite);
  });
});

describe('Medição de uso (S4 AC 7)', () => {
  it('[C88] o useMedicao aceita assinatura-email e envia f: "assinatura-email"', () => {
    const ferramenta: Ferramenta = 'assinatura-email';
    const { result } = renderHook(() => useMedicao(ferramenta));
    act(() => result.current.marcar('visita'));
    expect(enviados(sendBeacon)).toEqual([{ f: 'assinatura-email', e: 'visita' }]);
  });

  it('[C89] marca a visita uma vez ao abrir, mesmo ao renderizar de novo', () => {
    const { rerender } = render(<Page />);
    rerender(<Page />);
    expect(enviados(sendBeacon)).toEqual([{ f: FERRAMENTA, e: 'visita' }]);
  });

  it.each([
    ['um campo de texto', () => digitar('Cargo ou profissão (opcional)', 'Confeiteira')],
    ['o modelo', () => escolher('Compacto')],
    ['a cor', () => escolher('Rosa')],
    ['a imagem', () => escolher('Sem imagem')],
  ])('[C90] o primeiro toque em %s marca comecou, uma vez só', (_nome, tocar) => {
    render(<Page />);
    expect(eventos(sendBeacon)).toEqual(['visita']);
    tocar();
    tocar();
    digitar('Frase (opcional)', 'Oi');
    expect(eventos(sendBeacon).filter((e) => e === 'comecou')).toHaveLength(1);
  });

  it('[C90] só sair de um campo, sem mudar nada, não marca comecou', () => {
    render(<Page />);
    fireEvent.blur(screen.getByLabelText('Nome'));
    expect(eventos(sendBeacon)).toEqual(['visita']);
  });

  it('[C90] restaurar do aparelho não marca comecou', () => {
    guardar({ nome: 'Ana Souza', facebook: 'facebook.com/docesdaana' });
    render(<Page />);
    expect(screen.getByLabelText('Nome')).toHaveValue('Ana Souza');
    expect(eventos(sendBeacon)).toEqual(['visita']);
  });

  it('[C91] marca resultado quando o nome faz a assinatura existir depois do comecou, uma vez só', () => {
    render(<Page />);
    digitar('Cargo ou profissão (opcional)', 'Confeiteira');
    expect(eventos(sendBeacon)).toEqual(['visita', 'comecou']);
    digitar('Nome', 'Ana');
    digitar('Nome', 'Ana Souza');
    digitar('Frase (opcional)', 'Oi');
    expect(eventos(sendBeacon)).toEqual(['visita', 'comecou', 'resultado']);
  });

  it('[C91] a assinatura que existia ao abrir não marca resultado, nem ao mudar um campo', () => {
    guardar({ nome: 'Ana Souza' });
    render(<Page />);
    expect(screen.getByTestId('assinatura')).toBeInTheDocument();
    expect(eventos(sendBeacon)).toEqual(['visita']);
    digitar('Frase (opcional)', 'Oi');
    expect(eventos(sendBeacon)).toEqual(['visita', 'comecou']);
  });

  it('[C91] apagar o nome e digitá-lo de novo faz a assinatura existir outra vez: marca resultado', () => {
    guardar({ nome: 'Ana Souza' });
    render(<Page />);
    digitar('Nome', '');
    digitar('Nome', 'Ana');
    expect(eventos(sendBeacon)).toEqual(['visita', 'comecou', 'resultado']);
  });

  it('[C92] abrir o recolhível do guia marca guia, uma vez só', () => {
    render(<Page />);
    const detalhes = screen.getByText('Como usar a sua assinatura').closest('details') as HTMLDetailsElement;
    for (let i = 0; i < 2; i++) {
      detalhes.setAttribute('open', '');
      fireEvent(detalhes, new Event('toggle'));
    }
    expect(eventos(sendBeacon)).toEqual(['visita', 'guia']);
  });

  it('[C93] o clique com o botão esquerdo em "Criar minha página" marca convite', () => {
    render(<Page />);
    const link = screen.getByRole('link', { name: 'Criar minha página' });
    semNavegar(link);
    fireEvent.click(link);
    expect(eventos(sendBeacon)).toEqual(['visita', 'convite']);
  });

  it('[C93] o clique com o botão do meio em "Criar minha página" marca convite', () => {
    render(<Page />);
    const link = screen.getByRole('link', { name: 'Criar minha página' });
    fireEvent(link, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
    expect(eventos(sendBeacon)).toEqual(['visita', 'convite']);
  });

  it('[C93] outro botão do mouse (direito) não marca convite', () => {
    render(<Page />);
    const link = screen.getByRole('link', { name: 'Criar minha página' });
    fireEvent(link, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 2 }));
    expect(eventos(sendBeacon)).toEqual(['visita']);
  });

  it('[C94] "Copiar código HTML" marca baixou uma vez por carga, mesmo copiando de novo', async () => {
    const primeira = render(<Page />);
    digitar('Nome', 'Ana Souza');
    await clicar('Copiar código HTML');
    await clicar('Copiar código HTML');
    expect(eventos(sendBeacon).filter((e) => e === 'baixou')).toHaveLength(1);

    // Outra carga da página conta outra vez.
    primeira.unmount();
    render(<Page />);
    await clicar('Copiar código HTML');
    expect(eventos(sendBeacon).filter((e) => e === 'baixou')).toHaveLength(2);
  });

  it('[C94] "Copiar assinatura" também marca baixou', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(() => Promise.resolve()), write: vi.fn(() => Promise.resolve()) },
    });
    vi.stubGlobal(
      'ClipboardItem',
      class {
        constructor(public dados: Record<string, Blob>) {}
      },
    );
    render(<Page />);
    digitar('Nome', 'Ana Souza');
    await clicar('Copiar assinatura');
    expect(eventos(sendBeacon).filter((e) => e === 'baixou')).toHaveLength(1);
  });

  it('[C95] quem volta com a assinatura guardada e só copia conta visita e baixou', async () => {
    guardar({ nome: 'Ana Souza', email: 'contato@docesdaana.com.br' });
    render(<Page />);
    await clicar('Copiar código HTML');
    expect(eventos(sendBeacon)).toEqual(['visita', 'baixou']);
    for (const envio of enviados(sendBeacon)) expect(envio.f).toBe(FERRAMENTA);
  });
});

describe('Sem anúncio nem terceiros (S4 AC 9)', () => {
  it('[C97] usada até a cópia, a página não tem script nem anúncio, e só pede a medição à rede', async () => {
    const fetchEspiao = vi.fn(() => Promise.reject(new Error('sem rede')));
    vi.stubGlobal('fetch', fetchEspiao);
    const xhr = vi.fn();
    vi.stubGlobal('XMLHttpRequest', xhr);

    const IMAGEM = 'https://meusite.com.br/logo.png';
    render(<Page />);
    digitar('Nome', 'Ana Souza');
    digitar('WhatsApp (opcional)', '(11) 98765-4321');
    digitar('Instagram', '@docesdaana');
    digitar('Facebook', 'facebook.com/docesdaana');
    digitar('LinkedIn', 'linkedin.com/in/anasouza');
    digitar('TikTok', '@docesdaana');
    digitar('YouTube', 'youtube.com/@docesdaana');
    escolher('Imagem da internet');
    digitar('Endereço da imagem', IMAGEM);
    await clicar('Copiar código HTML');

    expect(document.querySelectorAll('script')).toHaveLength(0);
    expect(document.body.innerHTML).not.toMatch(/adsbygoogle|googlesyndication|ca-pub-|<ins\b/i);

    // O único pedido de rede é a medição (sendBeacon), para a URL configurada; nada de fetch nem XHR.
    expect(fetchEspiao).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
    expect(sendBeacon.mock.calls.length).toBeGreaterThan(0);
    for (const [url] of sendBeacon.mock.calls) expect(url).toBe(URL_USO);

    // Os `src` de fora: só os ícones do Tools e a imagem que a pessoa informou.
    const externos = [...document.querySelectorAll('[src]')]
      .map((el) => el.getAttribute('src') ?? '')
      .filter((src) => /^(https?:)?\/\//.test(src));
    expect(externos).toContain(IMAGEM);
    expect(externos.some((src) => src.startsWith('https://tools.unumpeople.com.br/assinatura/v1/'))).toBe(true);
    for (const src of externos) {
      expect(src === IMAGEM || src.startsWith('https://tools.unumpeople.com.br/assinatura/v1/'), src).toBe(true);
    }
    // Nenhum outro elemento puxa recurso de fora (folha de estilo, iframe, objeto).
    expect(document.querySelectorAll('iframe, object, embed, link[rel="stylesheet"]')).toHaveLength(0);
  });
});
