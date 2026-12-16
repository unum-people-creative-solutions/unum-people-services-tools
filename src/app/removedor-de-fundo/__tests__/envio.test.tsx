import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registro } from '@/test/canvasFalso';
import {
  API,
  CHAVE_REMOVEDOR,
  ENVIO_URL,
  MENSAGEM_DE_FALHA,
  SESSAO,
  TEXTO_DA_ESPERA,
  abrirPagina,
  api,
  avancar,
  botaoTirar,
  cabecalhosDe,
  campoDoArquivo,
  consultas,
  corpoDe,
  desmontarPagina,
  entrarComSessao,
  escolherFoto,
  marcarTipo,
  passarNoTurnstile,
  posts,
  prepararPagina,
  principal,
  pronto,
  puts,
  tirarOFundo,
  turnstile,
  type RespostaFalsa,
} from '@/test/removedor';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => prepararPagina());
afterEach(() => desmontarPagina());

const visitanteGuardado = () => (JSON.parse(localStorage.getItem(CHAVE_REMOVEDOR)!) as { visitante_id: string }).visitante_id;

describe('removedor de fundo: o envio da foto reduzida', () => {
  it('C8: sem sessão, faz o POST público com visitante_id, tipo, medidas, tamanho e o token', async () => {
    registro.tamanhosDosBlobs = [654_321];
    abrirPagina();
    await escolherFoto('foto.jpg', 4000, 3000);
    marcarTipo('Logo');
    passarNoTurnstile('tok-1');
    await tirarOFundo();

    expect(posts()).toHaveLength(1);
    const post = posts()[0];
    expect(post.url).toBe(`${API}/public/tools/recortes`);
    const cabecalhos = cabecalhosDe(post);
    expect(cabecalhos.get('Content-Type')).toBe('application/json');
    expect(cabecalhos.has('Authorization')).toBe(false);
    expect(cabecalhos.has('X-Tenant-ID')).toBe(false);
    expect(corpoDe(post)).toEqual({
      visitante_id: visitanteGuardado(),
      tipo: 'logo',
      largura: 1024,
      altura: 768,
      tamanho: 654_321,
      turnstile_token: 'tok-1',
    });
  });

  it('C9: com sessão, faz o POST de /me com Authorization e X-Tenant-ID, sem visitante_id nem token', async () => {
    entrarComSessao();
    registro.tamanhosDosBlobs = [500_000];
    abrirPagina();
    await escolherFoto('foto.jpg', 800, 600);
    marcarTipo('Pessoa');
    await tirarOFundo();

    expect(posts()).toHaveLength(1);
    const post = posts()[0];
    expect(post.url).toBe(`${API}/me/tools/recortes`);
    expect(api.chamadas.some((c) => c.url.includes('/public/tools/recortes'))).toBe(false);
    const cabecalhos = cabecalhosDe(post);
    expect(cabecalhos.get('Authorization')).toBe(`Bearer ${SESSAO.idToken}`);
    expect(cabecalhos.get('X-Tenant-ID')).toBe(SESSAO.tenantId);
    expect(corpoDe(post)).toEqual({ tipo: 'pessoa', largura: 800, altura: 600, tamanho: 500_000 });
  });

  it('C10: sem sessão, o widget do Turnstile é desenhado com a action tools-recorte', () => {
    abrirPagina();
    expect(turnstile.widgets).toHaveLength(1);
    expect(turnstile.widgets[0].action).toBe('tools-recorte');
    expect(turnstile.widgets[0].sitekey).toBe('chave-do-site');
  });

  it('C10: com sessão, o widget do Turnstile não é desenhado', () => {
    entrarComSessao();
    abrirPagina();
    expect(turnstile.render).not.toHaveBeenCalled();
    expect(principal().queryByRole('group', { name: 'Verificação de segurança' })).toBeNull();
  });

  it.each([
    ['201', null],
    ['recusa 403', { status: 403, corpo: { error: 'verificacao_falhou' } }],
    ['recusa 429', { status: 429, corpo: { error: 'limite_da_rede' } }],
    ['falha de rede', 'rede'],
  ] as Array<[string, RespostaFalsa | null]>)(
    'C11: depois do POST (%s), o widget é reiniciado uma vez e o token usado é descartado',
    async (_, resposta) => {
      if (resposta) api.post = resposta;
      else api.consultas = [{ status: 200, corpo: { status: 'falhou' } }];
      abrirPagina();
      await escolherFoto();
      passarNoTurnstile('tok-1');
      await tirarOFundo();
      expect(posts()).toHaveLength(1);
      expect(turnstile.reset).toHaveBeenCalledTimes(1);
      expect(turnstile.reset).toHaveBeenCalledWith('widget-1');

      // chega ao fim (falha ou recusa) e a pessoa volta à escolha ("Tentar de novo" ou "Outra imagem")
      await avancar(1500);
      await avancar(0);
      const voltar =
        principal().queryByRole('button', { name: 'Tentar de novo' }) ??
        principal().getByRole('button', { name: 'Outra imagem' });
      fireEvent.click(voltar);
      await avancar(0);
      if (botaoTirar().hasAttribute('disabled')) await escolherFoto();
      expect(botaoTirar()).toBeEnabled();

      // sem um token novo, o usado não sai de novo
      api.post = { status: 201, corpo: { id: 'rec-2', envio_url: ENVIO_URL } };
      fireEvent.click(botaoTirar());
      await avancar(0);
      expect(posts().filter((p) => corpoDe(p).turnstile_token === 'tok-1')).toHaveLength(1);
      expect(posts().every((p) => corpoDe(p).turnstile_token === 'tok-1')).toBe(true);

      // com o token novo, o recorte seguinte sai com ele
      passarNoTurnstile('tok-2');
      await tirarOFundo();
      expect(posts()).toHaveLength(2);
      expect(corpoDe(posts()[1]).turnstile_token).toBe('tok-2');
      expect(turnstile.reset).toHaveBeenCalledTimes(2);
    },
  );

  it('C12: depois do 201, faz o PUT na envio_url com o JPEG e só o Content-Type, e só então consulta', async () => {
    let terminarPut!: (r: RespostaFalsa) => void;
    api.put = new Promise((resolver) => (terminarPut = resolver));
    abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    await tirarOFundo();

    expect(puts()).toHaveLength(1);
    const put = puts()[0];
    expect(put.url).toBe(ENVIO_URL);
    expect(put.init.method).toBe('PUT');
    const jpeg = registro.codificacoes.find((c) => c.tipo === 'image/jpeg')!.blob;
    expect(put.init.body).toBe(jpeg);
    const cabecalhos = cabecalhosDe(put);
    expect([...cabecalhos.keys()]).toEqual(['content-type']);
    expect(cabecalhos.get('Content-Type')).toBe('image/jpeg');

    // com o PUT ainda sem resposta, nenhuma consulta sai
    await avancar(5000);
    expect(consultas()).toHaveLength(0);
    terminarPut({ status: 200 });
    await avancar(0);
    await avancar(1500);
    expect(consultas()).toHaveLength(1);
    expect(consultas()[0].t).toBeGreaterThan(puts()[0].t);
  });

  it('C13: da hora do clique até o fim, mostra o loader de 56 px com o texto e desabilita os 6 controles', async () => {
    let terminarPost!: (r: RespostaFalsa) => void;
    api.post = new Promise((resolver) => (terminarPost = resolver));
    api.consultas = [{ status: 200, corpo: { status: 'processando' } }, pronto()];
    abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    expect(principal().queryByText(TEXTO_DA_ESPERA)).toBeNull();

    const controles = () => [
      principal().getByRole('button', { name: 'Escolher imagem' }),
      principal().getByRole('radio', { name: 'Produto' }),
      principal().getByRole('radio', { name: 'Logo' }),
      principal().getByRole('radio', { name: 'Pessoa' }),
      principal().getByRole('radio', { name: 'Outro' }),
      principal().getByRole('button', { name: 'Tirar o fundo' }),
    ];
    const conferirEspera = () => {
      expect(principal().getByText(TEXTO_DA_ESPERA)).toBeInTheDocument();
      const loader = screen.getByRole('main').querySelector('svg.up-loader');
      expect(loader).not.toBeNull();
      expect(loader!.getAttribute('width')).toBe('56');
      for (const controle of controles()) expect(controle).toBeDisabled();
      expect(campoDoArquivo()).toBeDisabled();
    };

    fireEvent.click(botaoTirar());
    conferirEspera(); // logo no clique, antes da redução e do POST
    await avancar(0);
    conferirEspera(); // esperando o POST
    terminarPost({ status: 201, corpo: { id: 'rec-1', envio_url: ENVIO_URL } });
    await avancar(1500);
    conferirEspera(); // consultando: processando
    await avancar(1500);
    await avancar(0);
    // pronto: o loader sai
    expect(principal().queryByText(TEXTO_DA_ESPERA)).toBeNull();
    expect(screen.getByRole('main').querySelector('svg.up-loader')).toBeNull();
  });

  it('C13: a falha também tira o loader e mostra a mensagem', async () => {
    api.post = 'rede';
    abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    await tirarOFundo();
    expect(principal().queryByText(TEXTO_DA_ESPERA)).toBeNull();
    expect(principal().getByText(MENSAGEM_DE_FALHA)).toBeInTheDocument();
  });

  it('C30: dois cliques no mesmo instante fazem um POST só', async () => {
    abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    const botao = botaoTirar();
    // no mesmo lote: o segundo clique chega antes de a tela se refazer com o botão desabilitado
    act(() => {
      botao.click();
      botao.click();
    });
    await avancar(0);
    expect(posts()).toHaveLength(1);
  });
});
