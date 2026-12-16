import { fireEvent, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHAVE_SESSAO } from '@/lib/sessao';
import Page from '../page';
import {
  API,
  CHAVE_REMOVEDOR,
  SESSAO,
  UUID_V4,
  abrirPagina,
  abrirPaginaDoServidor,
  api,
  avancar,
  cabecalhosDe,
  chamadasDoTenants,
  chegarAoResultado,
  cotaDe,
  cotas,
  desmontarPagina,
  entrarComSessao,
  escolherFoto,
  marcarTipo,
  passarNoTurnstile,
  prepararPagina,
  principal,
  tirarOFundo,
  turnstile,
} from '@/test/removedor';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => prepararPagina());
afterEach(() => desmontarPagina());

const visitanteGuardado = () =>
  (JSON.parse(localStorage.getItem(CHAVE_REMOVEDOR)!) as { visitante_id: string }).visitante_id;
const DE_2 = 'Hoje você ainda pode tirar o fundo de 2 imagens.';
const DE_1 = 'Hoje você ainda pode tirar o fundo de 1 imagem.';
const CONTAS = [
  { id: 'conta-a', nome_negocio: 'Padaria Sol' },
  { id: 'conta-b', nome_negocio: 'Ateliê Lua' },
];

describe('removedor de fundo: a cota do dia', () => {
  it('C32: sem sessão, ao abrir a página chama a cota pública com o visitante_id, sem Authorization', async () => {
    abrirPagina();
    await avancar(0);
    expect(cotas()).toHaveLength(1);
    const [chamada] = cotas();
    expect(chamada.url).toBe(`${API}/public/tools/recortes/cota?visitante_id=${visitanteGuardado()}`);
    expect(chamada.metodo).toBe('GET');
    expect(cabecalhosDe(chamada).has('Authorization')).toBe(false);
    expect(cabecalhosDe(chamada).has('X-Tenant-ID')).toBe(false);
  });

  it('C32: com sessão, chama a cota de /me com Authorization e X-Tenant-ID, e não a pública', async () => {
    entrarComSessao();
    abrirPagina();
    await avancar(0);
    expect(cotas()).toHaveLength(1);
    const [chamada] = cotas();
    expect(chamada.url).toBe(`${API}/me/tools/recortes/cota`);
    expect(cabecalhosDe(chamada).get('Authorization')).toBe(`Bearer ${SESSAO.idToken}`);
    expect(cabecalhosDe(chamada).get('X-Tenant-ID')).toBe(SESSAO.tenantId);
    expect(cotas().some((c) => c.url.includes('/public/'))).toBe(false);
  });

  it.each([
    [2, 'Hoje você ainda pode tirar o fundo de 2 imagens.'],
    [1, 'Hoje você ainda pode tirar o fundo de 1 imagem.'],
    [0, 'Você já usou todos os recortes de hoje.'],
    [6, 'Hoje você ainda pode tirar o fundo de 6 imagens.'],
  ])('C33: com restantes %i o contador diz "%s"', async (restantes, texto) => {
    api.cotas = [cotaDe(restantes, restantes === 6 ? 'com_cadastro' : 'sem_cadastro')];
    abrirPagina();
    await avancar(0);
    expect(principal().getByText(texto)).toBeInTheDocument();
    // um só contador na tela
    expect(principal().queryAllByText(/Hoje você ainda pode|todos os recortes de hoje/)).toHaveLength(1);
  });

  it('C33: enquanto a cota não chegou, o contador não aparece', () => {
    api.cotas = [new Promise(() => undefined) as never];
    abrirPagina();
    expect(principal().queryByText(/Hoje você ainda pode|todos os recortes de hoje/)).toBeNull();
  });

  it('C34: depois de um recorte pronto, mostra o restantes da nova resposta (2 → 1)', async () => {
    api.cotas = [cotaDe(2), cotaDe(1)];
    abrirPagina();
    await avancar(0);
    expect(principal().getByText(DE_2)).toBeInTheDocument();
    expect(cotas()).toHaveLength(1);

    await chegarAoResultado();
    expect(cotas()).toHaveLength(2);
    expect(principal().getByText(DE_1)).toBeInTheDocument();
    expect(principal().queryByText(DE_2)).toBeNull();
  });

  it.each([
    ['sem_objeto', { status: 'sem_objeto' }],
    ['falhou', { status: 'falhou' }],
  ])('C34: depois de um recorte %s, chama a cota de novo e mostra a resposta (2 → 2)', async (_, estado) => {
    api.cotas = [cotaDe(2), cotaDe(2)];
    api.consultas = [{ status: 200, corpo: estado }];
    abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    await tirarOFundo();
    expect(cotas()).toHaveLength(1);
    await avancar(1500);
    await avancar(0);
    expect(cotas()).toHaveLength(2);
    expect(principal().getByText(DE_2)).toBeInTheDocument();
  });

  it('C34: a cota que a resposta traz vale, mesmo quando "sobe" (não conta por conta própria)', async () => {
    api.cotas = [cotaDe(1), cotaDe(2)];
    api.consultas = [{ status: 200, corpo: { status: 'falhou' } }];
    abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    await tirarOFundo();
    await avancar(1500);
    await avancar(0);
    expect(principal().getByText(DE_2)).toBeInTheDocument();
  });

  it('C35: sem sessão, mostra "Sem cadastro: 2 por dia..." e o link "Criar conta grátis" para /criar-conta', async () => {
    abrirPagina();
    await avancar(0);
    expect(principal().getByText('Sem cadastro: 2 por dia. Com a conta grátis: 6 por dia.')).toBeInTheDocument();
    expect(principal().getByRole('link', { name: 'Criar conta grátis' })).toHaveAttribute('href', '/criar-conta');
  });

  it('C35: com sessão, nem o texto nem o link aparecem', async () => {
    entrarComSessao();
    abrirPagina();
    await avancar(0);
    expect(principal().queryByText(/Sem cadastro: 2 por dia/)).toBeNull();
    expect(principal().queryByRole('link', { name: 'Criar conta grátis' })).toBeNull();
  });
});

describe('removedor de fundo: a visita direta (SSR + hidratação)', () => {
  const ID_GUARDADO = '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f';
  const guardado = () => JSON.parse(localStorage.getItem(CHAVE_REMOVEDOR) ?? 'null') as Record<string, unknown> | null;
  const scriptDaCloudflare = () => document.getElementById('turnstile-api');
  // Sem `window.turnstile`, quem monta o Turnstile injeta o script da Cloudflare no documento.
  const semOTurnstileCarregado = () => Reflect.deleteProperty(window, 'turnstile');

  afterEach(() => scriptDaCloudflare()?.remove());

  it('C32: com sessão, a visita direta chama só a cota de /me, uma vez, com Authorization e X-Tenant-ID', async () => {
    entrarComSessao();
    abrirPaginaDoServidor();
    await avancar(0);
    await avancar(3000);
    expect(cotas()).toHaveLength(1);
    const [chamada] = cotas();
    expect(chamada.url).toBe(`${API}/me/tools/recortes/cota`);
    expect(cabecalhosDe(chamada).get('Authorization')).toBe(`Bearer ${SESSAO.idToken}`);
    expect(cabecalhosDe(chamada).get('X-Tenant-ID')).toBe(SESSAO.tenantId);
    expect(api.chamadas.some((c) => c.url.includes('/public/'))).toBe(false);
  });

  it('C54: sem sessão, a visita direta chama uma só cota pública, com o visitante_id que fica guardado', async () => {
    abrirPaginaDoServidor();
    await avancar(0);
    await avancar(3000);
    expect(guardado()?.visitante_id).toMatch(UUID_V4);
    expect(cotas()).toHaveLength(1);
    const [chamada] = cotas();
    expect(chamada.url).toBe(`${API}/public/tools/recortes/cota?visitante_id=${visitanteGuardado()}`);
    expect(cabecalhosDe(chamada).has('Authorization')).toBe(false);
  });

  it.each([
    ['no navegador', abrirPagina],
    ['vinda do servidor (SSR + hidratação)', abrirPaginaDoServidor],
  ])('C54: com sessão, a página %s não gera nem grava visitante_id, ao abrir nem ao escolher o tipo', async (_, abrir) => {
    entrarComSessao();
    abrir();
    await avancar(0);
    expect(localStorage.getItem(CHAVE_REMOVEDOR)).toBeNull();
    expect(api.chamadas.some((c) => c.url.includes('visitante_id'))).toBe(false);

    // escolher o tipo guarda só o tipo
    marcarTipo('Logo');
    await avancar(0);
    expect(guardado()).toEqual({ tipo: 'logo' });
    expect(principal().getByRole('radio', { name: 'Logo' })).toBeChecked();
    expect(cotas()).toHaveLength(1);
  });

  it.each([
    ['no navegador', abrirPagina],
    ['vinda do servidor (SSR + hidratação)', abrirPaginaDoServidor],
  ])('C54: com sessão, o visitante_id que já estava guardado continua o mesmo (%s)', async (_, abrir) => {
    localStorage.setItem(CHAVE_REMOVEDOR, JSON.stringify({ visitante_id: ID_GUARDADO, tipo: 'pessoa' }));
    entrarComSessao();
    abrir();
    await avancar(0);
    expect(guardado()).toEqual({ visitante_id: ID_GUARDADO, tipo: 'pessoa' });
    marcarTipo('Outro');
    await avancar(0);
    expect(guardado()).toEqual({ visitante_id: ID_GUARDADO, tipo: 'outro' });
    expect(cotas()).toHaveLength(1);
    expect(cotas()[0].url).toBe(`${API}/me/tools/recortes/cota`);
  });

  it('C55: o HTML que o servidor manda não traz o widget do Turnstile nem o "Sem cadastro"', () => {
    const html = renderToString(<Page />);
    // a página foi desenhada...
    expect(html).toContain('Tirar o fundo da imagem');
    // ...mas a pintura da hidratação não sabe se há sessão: nada do que é de quem não entrou
    expect(html).not.toContain('Verificação de segurança');
    expect(html).not.toContain('Sem cadastro: 2 por dia');
  });

  it('C55: com sessão, depois da hidratação o Turnstile não é desenhado nem o script da Cloudflare entra', async () => {
    semOTurnstileCarregado();
    entrarComSessao();
    abrirPaginaDoServidor();
    await avancar(0);
    expect(scriptDaCloudflare()).toBeNull();
    expect(turnstile.render).not.toHaveBeenCalled();
    expect(principal().queryByRole('group', { name: 'Verificação de segurança' })).toBeNull();
    expect(principal().queryByText(/Sem cadastro: 2 por dia/)).toBeNull();
    expect(principal().queryByRole('link', { name: 'Criar conta grátis' })).toBeNull();
  });

  it('C55: sem sessão, depois da hidratação o widget é desenhado com a action tools-recorte, e o texto e o link aparecem', async () => {
    abrirPaginaDoServidor();
    await avancar(0);
    expect(turnstile.render).toHaveBeenCalledTimes(1);
    expect(turnstile.widgets[0].action).toBe('tools-recorte');
    expect(principal().getByRole('group', { name: 'Verificação de segurança' })).toBeInTheDocument();
    expect(principal().getByText('Sem cadastro: 2 por dia. Com a conta grátis: 6 por dia.')).toBeInTheDocument();
    expect(principal().getByRole('link', { name: 'Criar conta grátis' })).toHaveAttribute('href', '/criar-conta');
  });

  it('C55: sem sessão, depois da hidratação o script da Cloudflare entra no documento', async () => {
    semOTurnstileCarregado();
    abrirPaginaDoServidor();
    await avancar(0);
    expect(scriptDaCloudflare()).not.toBeNull();
  });
});

describe('removedor de fundo: a conta ativa', () => {
  const seletor = () => principal().queryByRole('combobox', { name: 'Conta' });

  it('C43: com 2 contas, mostra o seletor "Conta" com uma opção por nome e a conta da sessão marcada', async () => {
    api.tenants = { status: 200, corpo: CONTAS };
    entrarComSessao();
    abrirPagina();
    await avancar(0);

    expect(chamadasDoTenants()).toHaveLength(1);
    expect(cabecalhosDe(chamadasDoTenants()[0]).get('Authorization')).toBe(`Bearer ${SESSAO.idToken}`);
    const caixa = seletor() as HTMLSelectElement;
    expect(caixa).not.toBeNull();
    const opcoes = within(caixa).getAllByRole('option');
    expect(opcoes.map((o) => o.textContent)).toEqual(['Padaria Sol', 'Ateliê Lua']);
    expect(caixa.value).toBe('conta-a');
    expect(within(caixa).getByRole('option', { name: 'Padaria Sol' })).toHaveProperty('selected', true);
  });

  it('C43: com a sessão apontando a segunda conta, é ela a marcada', async () => {
    api.tenants = { status: 200, corpo: CONTAS };
    entrarComSessao({ ...SESSAO, tenantId: 'conta-b' });
    abrirPagina();
    await avancar(0);
    expect((seletor() as HTMLSelectElement).value).toBe('conta-b');
    expect(within(seletor()!).getByRole('option', { name: 'Ateliê Lua' })).toHaveProperty('selected', true);
  });

  it('C43: com 1 conta, não mostra o seletor', async () => {
    api.tenants = { status: 200, corpo: [CONTAS[0]] };
    entrarComSessao();
    abrirPagina();
    await avancar(0);
    expect(chamadasDoTenants()).toHaveLength(1);
    expect(seletor()).toBeNull();
  });

  it('C43: sem sessão, não chama GET /me/tenants e não mostra o seletor', async () => {
    api.tenants = { status: 200, corpo: CONTAS };
    abrirPagina();
    await avancar(0);
    expect(chamadasDoTenants()).toHaveLength(0);
    expect(seletor()).toBeNull();
  });

  it('C43: se GET /me/tenants falha, a página abre sem o seletor', async () => {
    api.tenants = 'rede';
    entrarComSessao();
    abrirPagina();
    await avancar(0);
    expect(seletor()).toBeNull();
    expect(principal().getByRole('button', { name: 'Escolher imagem' })).toBeEnabled();
  });

  it('C44: escolher outra conta grava o tenantId (mantendo e-mail e idToken) e recarrega a cota com o novo X-Tenant-ID', async () => {
    api.tenants = { status: 200, corpo: CONTAS };
    api.cotas = [cotaDe(6, 'com_cadastro'), cotaDe(3, 'com_cadastro')];
    entrarComSessao();
    abrirPagina();
    await avancar(0);
    expect(principal().getByText('Hoje você ainda pode tirar o fundo de 6 imagens.')).toBeInTheDocument();
    expect(cotas()).toHaveLength(1);

    fireEvent.change(seletor()!, { target: { value: 'conta-b' } });
    await avancar(0);

    expect(JSON.parse(localStorage.getItem(CHAVE_SESSAO)!)).toEqual({
      email: SESSAO.email,
      idToken: SESSAO.idToken,
      tenantId: 'conta-b',
    });
    expect(cotas()).toHaveLength(2);
    expect(cotas()[1].url).toBe(`${API}/me/tools/recortes/cota`);
    expect(cabecalhosDe(cotas()[1]).get('X-Tenant-ID')).toBe('conta-b');
    expect(cabecalhosDe(cotas()[1]).get('Authorization')).toBe(`Bearer ${SESSAO.idToken}`);
    expect(principal().getByText('Hoje você ainda pode tirar o fundo de 3 imagens.')).toBeInTheDocument();
    expect((seletor() as HTMLSelectElement).value).toBe('conta-b');
    // a troca não chama /me/tenants de novo
    expect(chamadasDoTenants()).toHaveLength(1);
  });

  it('C44: o recorte seguinte à troca sai com o novo X-Tenant-ID', async () => {
    api.tenants = { status: 200, corpo: CONTAS };
    entrarComSessao();
    abrirPagina();
    await avancar(0);
    fireEvent.change(seletor()!, { target: { value: 'conta-b' } });
    await avancar(0);
    await escolherFoto();
    await tirarOFundo();
    const post = api.chamadas.find((c) => c.metodo === 'POST')!;
    expect(cabecalhosDe(post).get('X-Tenant-ID')).toBe('conta-b');
  });
});

describe('removedor de fundo: o que sai do aparelho', () => {
  it('C45: a página diz que a foto vai reduzida e é apagada assim que o recorte termina', () => {
    abrirPagina();
    expect(
      screen.getByText(
        'A foto vai reduzida para o nosso servidor só para o recorte e é apagada assim que ele termina.',
      ),
    ).toBeInTheDocument();
  });
});
