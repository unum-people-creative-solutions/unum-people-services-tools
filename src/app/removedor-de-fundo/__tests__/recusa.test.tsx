import { fireEvent, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHAVE_ORIGEM } from '@/lib/login';
import {
  MENSAGEM_DE_FALHA,
  abrirPagina,
  api,
  avancar,
  botaoTirar,
  campoDoArquivo,
  chegarAoResultado,
  consultas,
  cotaDe,
  cotas,
  desmontarPagina,
  entrarComSessao,
  escolherFoto,
  passarNoTurnstile,
  posts,
  prepararPagina,
  principal,
  puts,
  tirarOFundo,
  type NivelFalso,
  type RespostaFalsa,
} from '@/test/removedor';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => prepararPagina());
afterEach(() => {
  desmontarPagina();
  window.history.pushState({}, '', '/');
  sessionStorage.clear();
});

const PLANOS =
  'https://unumpeople.app/?utm_source=tools&utm_medium=limite&utm_campaign=removedor-fundo';
const AVISOS: Record<NivelFalso, string> = {
  sem_cadastro:
    'Você já usou os 2 recortes de hoje. Crie sua conta grátis e tire o fundo de até 6 imagens por dia.',
  com_cadastro:
    'Você já usou os 6 recortes de hoje. Assinantes da Unum People tiram o fundo de até 60 imagens por dia.',
  pagante: 'Você já usou os 60 recortes de hoje. Volte amanhã.',
};
const NIVEIS: NivelFalso[] = ['sem_cadastro', 'com_cadastro', 'pagante'];
const LIMITE = { sem_cadastro: 2, com_cadastro: 6, pagante: 60 };

/** Abre a página (com sessão fora do nível `sem_cadastro`), escolhe a foto e usa "Tirar o fundo". */
async function tentar(nivel: NivelFalso = 'sem_cadastro') {
  if (nivel !== 'sem_cadastro') entrarComSessao();
  abrirPagina();
  await escolherFoto();
  if (nivel === 'sem_cadastro') passarNoTurnstile();
  await tirarOFundo();
  await avancar(0);
}

function conferirAviso(nivel: NivelFalso) {
  const main = principal();
  // o texto e o próximo passo do nível ficam juntos, na mesma caixa
  const caixa = within(main.getByText(AVISOS[nivel]).parentElement as HTMLElement);
  if (nivel === 'sem_cadastro') {
    expect(caixa.getByRole('link', { name: 'Criar conta grátis' })).toHaveAttribute('href', '/criar-conta');
    expect(caixa.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/entrar');
    expect(caixa.queryByRole('link', { name: 'Conhecer os planos' })).toBeNull();
  } else if (nivel === 'com_cadastro') {
    expect(caixa.getByRole('link', { name: 'Conhecer os planos' })).toHaveAttribute('href', PLANOS);
    expect(main.queryByRole('link', { name: 'Criar conta grátis' })).toBeNull();
    expect(main.queryByRole('link', { name: 'Entrar' })).toBeNull();
  } else {
    // quem já paga só lê: nem link nem botão de conta ou de plano
    expect(caixa.queryAllByRole('link')).toHaveLength(0);
    expect(caixa.queryAllByRole('button')).toHaveLength(0);
    expect(main.queryByRole('link', { name: 'Criar conta grátis' })).toBeNull();
    expect(main.queryByRole('link', { name: 'Entrar' })).toBeNull();
    expect(main.queryByRole('link', { name: 'Conhecer os planos' })).toBeNull();
  }
}

describe('removedor de fundo: o aviso de limite', () => {
  it.each(NIVEIS)('C36: o 429 limite_diario do nível %s mostra o aviso do nível', async (nivel) => {
    api.post = { status: 429, corpo: { error: 'limite_diario', nivel, limite: LIMITE[nivel] } };
    await tentar(nivel);
    conferirAviso(nivel);
    expect(puts()).toHaveLength(0);
    expect(consultas()).toHaveLength(0);
  });

  it('C36: o "Entrar" do aviso guarda /removedor-de-fundo como origem do login, como o do cabeçalho', async () => {
    window.history.pushState({}, '', '/removedor-de-fundo');
    api.post = { status: 429, corpo: { error: 'limite_diario', nivel: 'sem_cadastro', limite: 2 } };
    await tentar('sem_cadastro');
    expect(sessionStorage.getItem(CHAVE_ORIGEM)).toBeNull();
    fireEvent.click(principal().getByRole('link', { name: 'Entrar' }));
    expect(sessionStorage.getItem(CHAVE_ORIGEM)).toBe('/removedor-de-fundo');
  });

  it('C36: depois do 429 limite_diario a cota é chamada de novo, para o contador não contradizer o aviso', async () => {
    api.cotas = [cotaDe(2), cotaDe(0)];
    api.post = { status: 429, corpo: { error: 'limite_diario', nivel: 'sem_cadastro', limite: 2 } };
    await tentar('sem_cadastro');
    expect(cotas()).toHaveLength(2);
    expect(principal().getByText('Você já usou todos os recortes de hoje.')).toBeInTheDocument();
    // o aviso aparece uma vez só
    expect(principal().getAllByText(AVISOS.sem_cadastro)).toHaveLength(1);
  });

  it('C37: um nível desconhecido no 429 limite_diario cai na mensagem de falha (Q1)', async () => {
    api.post = { status: 429, corpo: { error: 'limite_diario', nivel: 'outro', limite: 9 } };
    await tentar('sem_cadastro');
    expect(principal().getByText(MENSAGEM_DE_FALHA)).toBeInTheDocument();
  });

  it.each(NIVEIS)('C37: a cota com restantes 0 ao abrir a página mostra o aviso do nível %s', async (nivel) => {
    if (nivel !== 'sem_cadastro') entrarComSessao();
    api.cotas = [cotaDe(0, nivel)];
    abrirPagina();
    await avancar(0);
    conferirAviso(nivel);
  });

  it.each(NIVEIS)('C37: a cota que chega a 0 depois de um recorte mostra o aviso do nível %s', async (nivel) => {
    if (nivel !== 'sem_cadastro') entrarComSessao();
    api.cotas = [cotaDe(1, nivel), cotaDe(0, nivel)];
    abrirPagina();
    await avancar(0);
    expect(principal().queryByText(AVISOS[nivel])).toBeNull();
    await chegarAoResultado();
    conferirAviso(nivel);
  });

  it('C37: com restantes acima de 0 nenhum aviso aparece', async () => {
    abrirPagina();
    await avancar(0);
    for (const nivel of NIVEIS) expect(principal().queryByText(AVISOS[nivel])).toBeNull();
  });
});

describe('removedor de fundo: a recusa do POST', () => {
  it.each([
    [429, 'limite_da_rede', 'Muitos recortes feitos desta rede hoje. Entre com a sua conta para continuar.'],
    [429, 'teto_geral', 'O removedor atingiu o limite de hoje. Volte amanhã.'],
    [409, 'recorte_em_andamento', 'Espere o recorte anterior terminar.'],
    [403, 'verificacao_falhou', 'Não foi possível confirmar que você não é um robô. Tente de novo.'],
    [404, 'recurso_desligado', 'O removedor de fundo volta em breve.'],
  ])('C38: %i %s mostra a mensagem do caso, com "Outra imagem", sem PUT nem consulta', async (status, erro, texto) => {
    api.post = { status, corpo: { error: erro } };
    await tentar();
    await avancar(10_000);
    expect(principal().getByText(texto)).toBeInTheDocument();
    expect(principal().queryByText(MENSAGEM_DE_FALHA)).toBeNull();
    expect(principal().getByRole('button', { name: 'Outra imagem' })).toBeEnabled();
    expect(principal().queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
    expect(posts()).toHaveLength(1);
    expect(puts()).toHaveLength(0);
    expect(consultas()).toHaveLength(0);
  });

  it.each([
    ['400 entrada_invalida', { status: 400, corpo: { error: 'entrada_invalida' } }],
    ['503 indisponivel', { status: 503, corpo: { error: 'indisponivel' } }],
    ['403 sem corpo', { status: 403 }],
    ['429 de outro código', { status: 429, corpo: { error: 'outro' } }],
  ] as Array<[string, RespostaFalsa]>)('C38: %s, fora da lista, cai na mensagem de falha (Q1)', async (_, resposta) => {
    api.post = resposta;
    await tentar();
    expect(principal().getByText(MENSAGEM_DE_FALHA)).toBeInTheDocument();
    expect(principal().getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('C38: um 403 na consulta não usa a mensagem do POST (só o POST tem mensagem por caso)', async () => {
    api.consultas = [{ status: 403, corpo: { error: 'verificacao_falhou' } }];
    await tentar();
    await avancar(1500);
    await avancar(0);
    expect(principal().getByText(MENSAGEM_DE_FALHA)).toBeInTheDocument();
    expect(principal().queryByText(/não é um robô/)).toBeNull();
  });
});

describe('removedor de fundo: o que não termina em resultado', () => {
  it('C39: sem_objeto mostra a mensagem com "Outra imagem", sem resultado, e a cota é a da resposta', async () => {
    api.cotas = [cotaDe(2), cotaDe(2)];
    api.consultas = [{ status: 200, corpo: { status: 'sem_objeto' } }];
    await tentar();
    await avancar(1500);
    await avancar(0);

    expect(
      principal().getByText('Não encontramos nada para recortar nessa imagem. Tente uma foto com o objeto mais visível.'),
    ).toBeInTheDocument();
    expect(principal().getByRole('button', { name: 'Outra imagem' })).toBeEnabled();
    expect(principal().queryByRole('button', { name: 'Baixar' })).toBeNull();
    expect(principal().queryByRole('button', { name: 'Baixar PNG' })).toBeNull();
    expect(principal().queryByRole('region', { name: 'Resultado' })).toBeNull();
    expect(principal().queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
    expect(principal().queryByText(MENSAGEM_DE_FALHA)).toBeNull();
    expect(principal().getByText('Hoje você ainda pode tirar o fundo de 2 imagens.')).toBeInTheDocument();
  });

  const FALHAS: Array<[string, () => Promise<void>]> = [
    ['status falhou', async () => {
      api.consultas = [{ status: 200, corpo: { status: 'falhou' } }];
      await tentar();
      await avancar(1500);
    }],
    ['status expirado', async () => {
      api.consultas = [{ status: 200, corpo: { status: 'expirado' } }];
      await tentar();
      await avancar(1500);
    }],
    ['180 s sem pronto', async () => {
      await tentar();
      await avancar(180_000);
    }],
    ['PUT com resposta diferente de 200', async () => {
      api.put = { status: 403 };
      await tentar();
    }],
    ['fetch do POST que rejeita', async () => {
      api.post = 'rede';
      await tentar();
    }],
    ['fetch da consulta que rejeita', async () => {
      api.consultas = ['rede'];
      await tentar();
      await avancar(1500);
    }],
  ];

  it.each(FALHAS)('C40: %s mostra a mensagem de falha com "Tentar de novo"', async (_, provocar) => {
    await provocar();
    await avancar(0);
    expect(principal().getByText(MENSAGEM_DE_FALHA)).toBeInTheDocument();
    expect(principal().getByRole('button', { name: 'Tentar de novo' })).toBeEnabled();
    expect(principal().queryByRole('button', { name: 'Baixar' })).toBeNull();
  });

  it('C41: "Tentar de novo" volta a escolhendo: a mensagem some, a imagem fica e os controles se habilitam, sem chamada', async () => {
    api.consultas = [{ status: 200, corpo: { status: 'falhou' } }];
    await tentar();
    await avancar(1500);
    await avancar(0);
    const antes = api.chamadas.length;

    fireEvent.click(principal().getByRole('button', { name: 'Tentar de novo' }));
    await avancar(5000);

    expect(principal().queryByText(MENSAGEM_DE_FALHA)).toBeNull();
    expect(principal().queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
    expect(principal().getByRole('img', { name: 'A imagem escolhida' })).toBeInTheDocument();
    expect(botaoTirar()).toBeEnabled();
    expect(principal().getByRole('button', { name: 'Escolher imagem' })).toBeEnabled();
    for (const nome of ['Produto', 'Logo', 'Pessoa', 'Outro']) {
      expect(principal().getByRole('radio', { name: nome })).toBeEnabled();
    }
    expect(campoDoArquivo()).toBeEnabled();
    expect(api.chamadas).toHaveLength(antes);
  });

  it('C42: "Outra imagem" a partir de pronto tira a prévia e o resultado e desabilita "Tirar o fundo"', async () => {
    abrirPagina();
    await chegarAoResultado();
    expect(principal().getByRole('region', { name: 'Resultado' })).toBeInTheDocument();
    fireEvent.click(principal().getByRole('button', { name: 'Outra imagem' }));
    await avancar(0);
    expect(principal().queryByRole('region', { name: 'Resultado' })).toBeNull();
    expect(principal().queryByRole('img', { name: 'A imagem escolhida' })).toBeNull();
    expect(botaoTirar()).toBeDisabled();
    expect(principal().getByRole('button', { name: 'Escolher imagem' })).toBeEnabled();
  });

  it('C42: "Outra imagem" a partir de sem_objeto tira a mensagem e a prévia e desabilita "Tirar o fundo"', async () => {
    api.consultas = [{ status: 200, corpo: { status: 'sem_objeto' } }];
    await tentar();
    await avancar(1500);
    await avancar(0);
    fireEvent.click(principal().getByRole('button', { name: 'Outra imagem' }));
    await avancar(0);
    expect(principal().queryByText(/Não encontramos nada para recortar/)).toBeNull();
    expect(principal().queryByRole('img', { name: 'A imagem escolhida' })).toBeNull();
    expect(botaoTirar()).toBeDisabled();
  });

  it('C42: "Outra imagem" a partir de uma recusa tira a mensagem e a prévia e desabilita "Tirar o fundo"', async () => {
    api.post = { status: 409, corpo: { error: 'recorte_em_andamento' } };
    await tentar();
    expect(principal().getByText('Espere o recorte anterior terminar.')).toBeInTheDocument();
    fireEvent.click(principal().getByRole('button', { name: 'Outra imagem' }));
    await avancar(0);
    expect(principal().queryByText('Espere o recorte anterior terminar.')).toBeNull();
    expect(principal().queryByRole('img', { name: 'A imagem escolhida' })).toBeNull();
    expect(botaoTirar()).toBeDisabled();
  });

  it('C42: "Outra imagem" a partir do aviso de limite também volta à escolha', async () => {
    api.post = { status: 429, corpo: { error: 'limite_diario', nivel: 'pagante', limite: 60 } };
    await tentar('pagante');
    fireEvent.click(principal().getByRole('button', { name: 'Outra imagem' }));
    await avancar(0);
    expect(principal().queryByRole('img', { name: 'A imagem escolhida' })).toBeNull();
    expect(botaoTirar()).toBeDisabled();
    expect(principal().getByRole('button', { name: 'Escolher imagem' })).toBeEnabled();
  });
});
