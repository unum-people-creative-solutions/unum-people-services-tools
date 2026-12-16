import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  API,
  CHAVE_REMOVEDOR,
  ID,
  MENSAGEM_DE_FALHA,
  SESSAO,
  abrirPagina,
  api,
  avancar,
  cabecalhosDe,
  consultas,
  desmontarPagina,
  entrarComSessao,
  escolherFoto,
  passarNoTurnstile,
  prepararPagina,
  principal,
  puts,
  tirarOFundo,
} from '@/test/removedor';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => prepararPagina());
afterEach(() => desmontarPagina());

const visitanteGuardado = () => (JSON.parse(localStorage.getItem(CHAVE_REMOVEDOR)!) as { visitante_id: string }).visitante_id;
const instantes = (inicio: number) => consultas().map((c) => c.t - inicio);

describe('removedor de fundo: a espera do recorte', () => {
  it('C14: sem sessão, consulta a rota pública com visitante_id a cada 1 500 ms, sem Authorization', async () => {
    api.consultas = [
      { status: 200, corpo: { status: 'aguardando_envio' } },
      { status: 200, corpo: { status: 'processando' } },
      { status: 200, corpo: { status: 'processando' } },
    ];
    abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    await tirarOFundo();
    const inicio = puts()[0].t;

    await avancar(1499);
    expect(consultas()).toHaveLength(0);
    await avancar(1);
    expect(instantes(inicio)).toEqual([1500]);
    await avancar(1500);
    expect(instantes(inicio)).toEqual([1500, 3000]);
    await avancar(1500);
    expect(instantes(inicio)).toEqual([1500, 3000, 4500]);
    await avancar(1500);
    expect(instantes(inicio)).toEqual([1500, 3000, 4500, 6000]);

    for (const consulta of consultas()) {
      expect(consulta.url).toBe(`${API}/public/tools/recortes/${ID}?visitante_id=${visitanteGuardado()}`);
      expect(consulta.metodo).toBe('GET');
      expect(cabecalhosDe(consulta).has('Authorization')).toBe(false);
      expect(cabecalhosDe(consulta).has('X-Tenant-ID')).toBe(false);
    }
  });

  it('C15: com sessão, consulta a rota /me com Authorization e X-Tenant-ID, nos mesmos instantes', async () => {
    entrarComSessao();
    abrirPagina();
    await escolherFoto();
    await tirarOFundo();
    const inicio = puts()[0].t;

    await avancar(1499);
    expect(consultas()).toHaveLength(0);
    await avancar(1);
    await avancar(1500);
    expect(instantes(inicio)).toEqual([1500, 3000]);
    for (const consulta of consultas()) {
      expect(consulta.url).toBe(`${API}/me/tools/recortes/${ID}`);
      expect(cabecalhosDe(consulta).get('Authorization')).toBe(`Bearer ${SESSAO.idToken}`);
      expect(cabecalhosDe(consulta).get('X-Tenant-ID')).toBe(SESSAO.tenantId);
    }
  });

  it('C16: sem pronto, para aos 180 s do PUT: 120 consultas, a última em 180 000 ms, e mostra a falha', async () => {
    abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    await tirarOFundo();
    const inicio = puts()[0].t;

    await avancar(179_999);
    expect(consultas()).toHaveLength(119);
    expect(principal().queryByText(MENSAGEM_DE_FALHA)).toBeNull();
    await avancar(1);
    await avancar(0);
    expect(consultas()).toHaveLength(120);
    expect(consultas().at(-1)!.t - inicio).toBe(180_000);
    expect(instantes(inicio)).toEqual(Array.from({ length: 120 }, (_, i) => (i + 1) * 1500));

    await avancar(1500);
    expect(consultas()).toHaveLength(120);
    await avancar(60_000);
    expect(consultas()).toHaveLength(120);
    expect(principal().getByText(MENSAGEM_DE_FALHA)).toBeInTheDocument();
    expect(principal().getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('C31: sair da página durante a espera cancela a consulta', async () => {
    const pagina = abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    await tirarOFundo();
    await avancar(1500);
    expect(consultas()).toHaveLength(1);

    pagina.unmount();
    await avancar(10_000);
    expect(consultas()).toHaveLength(1);
  });

  it('C31: sair da página antes do PUT terminar também não deixa consulta nenhuma sair', async () => {
    let terminarPut!: (r: { status: number }) => void;
    api.put = new Promise((resolver) => (terminarPut = resolver));
    const pagina = abrirPagina();
    await escolherFoto();
    passarNoTurnstile();
    await tirarOFundo();
    pagina.unmount();
    terminarPut({ status: 200 });
    await avancar(10_000);
    expect(consultas()).toHaveLength(0);
  });
});
