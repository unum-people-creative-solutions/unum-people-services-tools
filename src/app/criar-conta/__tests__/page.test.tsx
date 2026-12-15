import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CriarContaPage from '../page';
import { iniciarLogin } from '@/lib/login';

vi.mock('next/image', () => ({
  default: () => null,
}));
vi.mock('@/lib/login', () => ({ iniciarLogin: vi.fn(), sair: vi.fn(), guardarOrigem: vi.fn() }));

const API = 'https://api.exemplo.test';
const URL_DO_TERMO = 'https://exemplo.test/termo-de-uso';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const AVISO_NOME = 'Dê um nome de 2 a 60 caracteres.';
const AVISO_EMAIL = 'Informe um e-mail válido.';
const AVISO_TERMO = 'Aceite os termos de uso para criar a conta.';
const AVISO_ROBO = 'Confirme que você não é um robô.';

type Resposta = { status: number; corpo?: unknown } | 'rede' | Promise<{ status: number; corpo?: unknown }>;

let respostaDoPost: Resposta;
let posts: Array<{ url: string; init: RequestInit }>;
let widgets: Array<{ sitekey: string; callback: (token: string) => void }>;
let reset: ReturnType<typeof vi.fn>;

function instalarFetch(termo: string | null) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/public/plans')) {
        return { ok: true, status: 200, json: async () => ({ plans: termo ? [{ term_url: termo }] : [{}] }) };
      }
      posts.push({ url, init: init ?? {} });
      const resposta = await respostaDoPost;
      if (resposta === 'rede') throw new TypeError('Failed to fetch');
      return { ok: resposta.status < 400, status: resposta.status, json: async () => resposta.corpo ?? {} };
    }),
  );
}

async function abrir(termo: string | null = URL_DO_TERMO) {
  instalarFetch(termo);
  return render(await CriarContaPage());
}

const principal = () => within(screen.getByRole('main'));

/** O visitante passa no Turnstile: a Cloudflare chama o callback com o token. */
function passarNoTurnstile(token = 'token-1') {
  act(() => widgets[widgets.length - 1].callback(token));
}

function preencher({ nome = 'Joana', email = 'joana@exemplo.com', termo = true, robo = true } = {}) {
  fireEvent.change(principal().getByLabelText('Seu nome'), { target: { value: nome } });
  fireEvent.change(principal().getByLabelText('Seu e-mail'), { target: { value: email } });
  if (termo) fireEvent.click(principal().getByLabelText(/Li e aceito os/));
  if (robo) passarNoTurnstile();
}

const criar = () => fireEvent.click(principal().getByRole('button', { name: 'Criar conta grátis' }));

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_URL', API);
  vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'chave-do-site');
  respostaDoPost = { status: 201, corpo: {} };
  posts = [];
  widgets = [];
  reset = vi.fn();
  vi.mocked(iniciarLogin).mockClear();
  Object.defineProperty(window, 'turnstile', {
    configurable: true,
    value: {
      render: vi.fn((_: HTMLElement, opcoes: { sitekey: string; callback: (token: string) => void }) => {
        widgets.push(opcoes);
        return `widget-${widgets.length}`;
      }),
      reset,
      remove: vi.fn(),
    },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, 'turnstile');
});

describe('página /criar-conta', () => {
  it('mostra o título, os campos, a caixa do termo, o Turnstile e o botão', async () => {
    await abrir();
    expect(screen.getByRole('heading', { level: 1, name: 'Crie sua conta grátis' })).toBeInTheDocument();
    expect(principal().getByLabelText('Seu nome')).toBeInTheDocument();
    expect(principal().getByLabelText('Seu e-mail')).toBeInTheDocument();
    expect(principal().getByRole('checkbox', { name: 'Li e aceito os termos de uso' })).toBeInTheDocument();
    expect(principal().getByRole('group', { name: 'Verificação de segurança' })).toBeInTheDocument();
    expect(widgets).toHaveLength(1);
    expect(widgets[0].sitekey).toBe('chave-do-site');
    expect(principal().getByRole('button', { name: 'Criar conta grátis' })).toBeInTheDocument();
  });

  it('com term_url o termo é um link e sem term_url a caixa fica sem link', async () => {
    const { unmount } = await abrir(URL_DO_TERMO);
    expect(principal().getByRole('link', { name: 'termos de uso' })).toHaveAttribute('href', URL_DO_TERMO);
    unmount();

    await abrir(null);
    expect(principal().getByRole('checkbox', { name: 'Li e aceito os termos de uso' })).toBeInTheDocument();
    expect(principal().queryByRole('link', { name: 'termos de uso' })).toBeNull();
  });

  it('campo errado mostra o aviso e não chama a API nos 4 campos', async () => {
    const casos: Array<[string, Parameters<typeof preencher>[0], string]> = [
      ['nome de 1 caractere', { nome: 'J' }, AVISO_NOME],
      ['e-mail joana@', { email: 'joana@' }, AVISO_EMAIL],
      ['termo sem marcar', { termo: false }, AVISO_TERMO],
      ['sem o Turnstile', { robo: false }, AVISO_ROBO],
    ];
    for (const [nome, campos, aviso] of casos) {
      const { unmount } = await abrir();
      preencher(campos);
      criar();
      expect(await principal().findByText(aviso), nome).toBeInTheDocument();
      expect(posts, nome).toHaveLength(0);
      unmount();
    }
  });

  it('envia o POST de /public/tools-gratuito com os cinco campos', async () => {
    await abrir();
    preencher({ nome: '  Joana Silva  ', email: ' joana@exemplo.com ' });
    criar();
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].url).toBe(`${API}/public/tools-gratuito`);
    expect(posts[0].init.method).toBe('POST');
    expect(new Headers(posts[0].init.headers).get('Content-Type')).toBe('application/json');
    const corpo = JSON.parse(posts[0].init.body as string);
    expect(Object.keys(corpo).sort()).toEqual(['aceite_termo', 'chave', 'email', 'nome', 'turnstile_token']);
    expect(corpo).toMatchObject({
      nome: 'Joana Silva',
      email: 'joana@exemplo.com',
      aceite_termo: true,
      turnstile_token: 'token-1',
    });
    expect(corpo.chave).toMatch(UUID);
  });

  it('mostra o loader de 18 px no botão enquanto espera', async () => {
    let terminar!: (r: { status: number }) => void;
    respostaDoPost = new Promise((resolver) => (terminar = resolver));
    await abrir();
    const botao = principal().getByRole('button', { name: 'Criar conta grátis' });
    expect(botao.querySelector('svg')).toBeNull();
    preencher();
    criar();
    await waitFor(() => expect(botao.querySelector('svg')).not.toBeNull());
    const loader = botao.querySelector('svg')!;
    expect(loader).toHaveClass('up-loader');
    expect(loader.getAttribute('width')).toBe('18');
    terminar({ status: 500 });
    await waitFor(() => expect(botao.querySelector('svg')).toBeNull());
  });

  it('desabilita o botão até a resposta e não envia duas vezes', async () => {
    let terminar!: (r: { status: number }) => void;
    respostaDoPost = new Promise((resolver) => (terminar = resolver));
    const { container } = await abrir();
    const botao = principal().getByRole('button', { name: 'Criar conta grátis' });
    expect(botao).toBeEnabled();
    preencher();
    criar();
    await waitFor(() => expect(botao).toBeDisabled());
    // um segundo envio durante a espera (Enter no campo, duplo toque) não chama a API de novo
    fireEvent.submit(container.querySelector('form')!);
    fireEvent.submit(container.querySelector('form')!);
    expect(posts).toHaveLength(1);
    terminar({ status: 500 });
    await waitFor(() => expect(botao).toBeEnabled());
  });

  it('a chave é um UUID, igual nos reenvios e nova ao abrir a página de novo', async () => {
    respostaDoPost = { status: 500 };
    const primeira = await abrir();
    preencher();
    criar();
    await waitFor(() => expect(posts).toHaveLength(1));
    // o reenvio na mesma página: o token foi gasto, a pessoa passa no Turnstile de novo
    await waitFor(() => expect(principal().getByRole('button', { name: 'Criar conta grátis' })).toBeEnabled());
    passarNoTurnstile('token-2');
    criar();
    await waitFor(() => expect(posts).toHaveLength(2));
    const chaves = posts.map((p) => JSON.parse(p.init.body as string).chave);
    expect(chaves[0]).toMatch(UUID);
    expect(chaves[1]).toBe(chaves[0]);
    primeira.unmount();

    // abrir a página de novo cria outra chave
    await abrir();
    preencher();
    criar();
    await waitFor(() => expect(posts).toHaveLength(3));
    const nova = JSON.parse(posts[2].init.body as string).chave;
    expect(nova).toMatch(UUID);
    expect(nova).not.toBe(chaves[0]);
  });

  it('201 mostra a senha provisória e o botão Entrar que inicia o login', async () => {
    await abrir();
    preencher();
    criar();
    expect(
      await screen.findByText('Sua conta foi criada. Enviamos a senha provisória para joana@exemplo.com.'),
    ).toBeInTheDocument();
    expect(principal().queryByRole('button', { name: 'Criar conta grátis' })).toBeNull();
    expect(iniciarLogin).not.toHaveBeenCalled();
    fireEvent.click(principal().getByRole('button', { name: 'Entrar' }));
    expect(iniciarLogin).toHaveBeenCalledTimes(1);
  });

  const RECUSAS: Array<[string, Resposta, string]> = [
    ['409', { status: 409, corpo: { error: 'email_ja_tem_conta' } }, 'Esse e-mail já tem conta na Unum. Entre com ele.'],
    ['429', { status: 429 }, 'Muitos cadastros hoje. Tente amanhã.'],
    ['403', { status: 403 }, 'Não foi possível confirmar que você não é um robô. Tente de novo.'],
    ['404', { status: 404, corpo: { error: 'recurso_desligado' } }, 'O cadastro no Tools ainda não está aberto.'],
    ['500', { status: 500 }, 'Não foi possível criar a sua conta. Tente de novo.'],
    ['rede', 'rede', 'Não foi possível criar a sua conta. Tente de novo.'],
  ];

  it('toda recusa mostra a mensagem e reinicia o Turnstile', async () => {
    for (const [nome, resposta, mensagem] of RECUSAS) {
      respostaDoPost = resposta;
      posts = [];
      reset.mockClear();
      const { unmount } = await abrir();
      preencher();
      criar();
      await waitFor(() => expect(principal().getByRole('alert'), nome).toHaveTextContent(mensagem));
      expect(reset, nome).toHaveBeenCalledTimes(1);

      // o token foi gasto: sem um novo, o próximo envio é recusado na tela
      criar();
      expect(await principal().findByText(AVISO_ROBO), nome).toBeInTheDocument();
      expect(posts, nome).toHaveLength(1);

      // com um novo token, o envio segue
      passarNoTurnstile('token-novo');
      criar();
      await waitFor(() => expect(posts, nome).toHaveLength(2));
      expect(JSON.parse(posts[1].init.body as string).turnstile_token, nome).toBe('token-novo');
      unmount();
    }
  });

  it('o 409 mostra o botão Entrar que inicia o login e as outras recusas não', async () => {
    for (const [nome, resposta] of RECUSAS) {
      respostaDoPost = resposta;
      vi.mocked(iniciarLogin).mockClear();
      const { unmount } = await abrir();
      preencher();
      criar();
      await waitFor(() => expect(principal().getByRole('alert')).not.toBeEmptyDOMElement());
      const entrar = principal().queryByRole('button', { name: 'Entrar' });
      if (nome === '409') {
        expect(entrar).not.toBeNull();
        fireEvent.click(entrar!);
        expect(iniciarLogin).toHaveBeenCalledTimes(1);
      } else {
        expect(entrar, nome).toBeNull();
      }
      unmount();
    }
  });

  it('400 com campo põe o aviso junto do campo', async () => {
    respostaDoPost = { status: 400, corpo: { error: 'cadastro_invalido', campo: 'email' } };
    await abrir();
    preencher();
    criar();
    const campo = principal().getByLabelText('Seu e-mail');
    await waitFor(() => expect(campo).toHaveAttribute('aria-invalid', 'true'));
    expect(campo).toHaveAccessibleDescription(AVISO_EMAIL);
    expect(principal().getByLabelText('Seu nome')).not.toHaveAttribute('aria-invalid');
    // o token foi gasto também aqui
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
