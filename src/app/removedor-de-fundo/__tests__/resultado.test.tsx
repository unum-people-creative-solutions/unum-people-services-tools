import { fireEvent, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contextoDe, pixelDe, registro, type ContextoFalso } from '@/test/canvasFalso';
import { desligarMedicao, enviados, ligarMedicao } from '@/test/medicao';
import {
  TEXTO_DA_ESPERA,
  avancar,
  abrirPagina,
  chegarAoResultado,
  consultas,
  desmontarPagina,
  prepararPagina,
  principal,
} from '@/test/removedor';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => prepararPagina());
afterEach(() => {
  desligarMedicao();
  desmontarPagina();
});

const resultado = () => principal().getByRole('img', { name: 'A imagem sem o fundo' }) as HTMLCanvasElement;
/** O que a prévia mostra agora: o último ImageData colocado no canvas do resultado. */
const naTela = () => {
  const ctx: ContextoFalso = contextoDe(resultado());
  return ctx.colocados.at(-1)!;
};
const metadeEsquerdaFundo = (u: number) => (u < 0.5 ? 0 : 255);

interface Baixado {
  nome: string;
  blob: Blob;
}
function espiarDownloads(): Baixado[] {
  const baixados: Baixado[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    baixados.push({ nome: this.download, blob: registro.objetos.get(this.href)! });
  });
  return baixados;
}

describe('removedor de fundo: o resultado', () => {
  it('C17: em pronto, aplica a máscara à foto original, mostra o resultado no xadrez e para de consultar', async () => {
    abrirPagina();
    await chegarAoResultado({ largura: 3000, altura: 2250 });
    expect(principal().queryByText(TEXTO_DA_ESPERA)).toBeNull();
    const canvas = resultado();
    expect(canvas.width).toBe(3000);
    expect(canvas.height).toBe(2250);
    expect(canvas.closest('[data-fundo="xadrez"]')).not.toBeNull();
    expect(principal().getByRole('button', { name: 'Baixar' })).toBeInTheDocument();
    expect(principal().getByRole('button', { name: 'Outra imagem' })).toBeInTheDocument();
    expect(principal().getByRole('radio', { name: 'Transparente' })).toBeChecked();

    // a composição desenhou a foto escolhida (3000 × 2250), não o JPEG reduzido de 1024 × 768
    const desenhos = registro.contextos.flatMap((c) => c.desenhos);
    const daFoto = desenhos.filter((d) => d.falsa?.largura === 3000 && d.falsa?.altura === 2250);
    const noTamanhoFinal = daFoto.filter((d) => d.largura === 3000 && d.altura === 2250);
    expect(noTamanhoFinal).toHaveLength(1);
    const daMascara = desenhos.filter((d) => d.falsa?.largura === 1024 && d.falsa?.altura === 768);
    expect(daMascara).toHaveLength(1);
    expect(daMascara[0]).toMatchObject({ largura: 3000, altura: 2250 });

    const total = consultas().length;
    await avancar(15_000);
    expect(consultas()).toHaveLength(total);
  });

  it.each(['Pessoa', 'Outro'] as const)('C17: no tipo %s, "Transparente" vem marcado', async (tipo) => {
    abrirPagina();
    await chegarAoResultado({ tipo, largura: 40, altura: 30 });
    expect(principal().getByRole('radio', { name: 'Transparente' })).toBeChecked();
    expect(principal().getByRole('button', { name: 'Baixar' })).toBeInTheDocument();
  });

  it('C23: com Logo, só "Baixar PNG" e "Outra imagem", sem a escolha do fundo', async () => {
    abrirPagina();
    await chegarAoResultado({ tipo: 'Logo', largura: 60, altura: 60 });
    expect(principal().getByRole('button', { name: 'Baixar PNG' })).toBeInTheDocument();
    expect(principal().getByRole('button', { name: 'Outra imagem' })).toBeInTheDocument();
    expect(principal().queryByRole('button', { name: 'Baixar' })).toBeNull();
    for (const nome of ['Transparente', 'Branco', 'Cor']) expect(principal().queryByRole('radio', { name: nome })).toBeNull();
    expect(principal().queryByLabelText('Cor do fundo')).toBeNull();
  });

  it.each(['Produto', 'Pessoa', 'Outro'] as const)(
    'C24: com %s, trocar o fundo redesenha a prévia sem chamar a API',
    async (tipo) => {
      abrirPagina();
      await chegarAoResultado({ tipo, largura: 40, altura: 30, mascara: metadeEsquerdaFundo });
      const grupo = principal().getByRole('radiogroup', { name: 'Fundo' });
      expect(within(grupo).getAllByRole('radio').map((r) => r.closest('label')?.textContent?.trim())).toEqual([
        'Transparente',
        'Branco',
        'Cor',
      ]);
      expect(principal().getByLabelText('Cor do fundo')).toBeInTheDocument();
      expect(principal().getByRole('button', { name: 'Baixar' })).toBeInTheDocument();
      // transparente: o fundo sai com alfa 0, o objeto fica
      expect(pixelDe(naTela(), 0, 0)[3]).toBe(0);
      expect(pixelDe(naTela(), 39, 29)).toEqual([200, 100, 50, 255]);

      const chamadas = vi.mocked(fetch).mock.calls.length;
      fireEvent.click(principal().getByRole('radio', { name: 'Branco' }));
      await avancar(0);
      expect(pixelDe(naTela(), 0, 0)).toEqual([255, 255, 255, 255]);
      expect(pixelDe(naTela(), 39, 29)).toEqual([200, 100, 50, 255]);

      fireEvent.click(principal().getByRole('radio', { name: 'Cor' }));
      fireEvent.change(principal().getByLabelText('Cor do fundo'), { target: { value: '#ff0000' } });
      await avancar(0);
      expect(pixelDe(naTela(), 0, 0)).toEqual([255, 0, 0, 255]);
      expect(pixelDe(naTela(), 39, 29)).toEqual([200, 100, 50, 255]);

      fireEvent.click(principal().getByRole('radio', { name: 'Transparente' }));
      await avancar(0);
      expect(pixelDe(naTela(), 0, 0)[3]).toBe(0);
      expect(vi.mocked(fetch).mock.calls.length).toBe(chamadas);
    },
  );

  it('C25: vitrine.jpg de 3000 × 2000, Produto, Branco → vitrine-sem-fundo.jpg, JPEG de 3000 × 2000 com fundo branco', async () => {
    const baixados = espiarDownloads();
    abrirPagina();
    await chegarAoResultado({ nome: 'vitrine.jpg', largura: 3000, altura: 2000, mascara: metadeEsquerdaFundo });
    fireEvent.click(principal().getByRole('radio', { name: 'Branco' }));
    await avancar(0);
    fireEvent.click(principal().getByRole('button', { name: 'Baixar' }));
    await avancar(0);

    expect(baixados).toHaveLength(1);
    expect(baixados[0].nome).toBe('vitrine-sem-fundo.jpg');
    expect(baixados[0].blob.type).toBe('image/jpeg');
    const codificacao = registro.codificacoes.find((c) => c.blob === baixados[0].blob)!;
    expect(codificacao).toMatchObject({ largura: 3000, altura: 2000, tipo: 'image/jpeg' });
    const pixels = contextoDe(codificacao.canvas).colocados.at(-1)!;
    expect(pixelDe(pixels, 0, 0)).toEqual([255, 255, 255, 255]);
    expect(pixelDe(pixels, 2999, 1999)).toEqual([200, 100, 50, 255]);
  }, 30_000);

  it('C25: logo.png de 600 × 600, Logo → logo-sem-fundo.png, PNG de 600 × 600 sem fundo', async () => {
    const baixados = espiarDownloads();
    abrirPagina();
    await chegarAoResultado({ nome: 'logo.png', tipo: 'Logo', largura: 600, altura: 600, mascara: metadeEsquerdaFundo });
    fireEvent.click(principal().getByRole('button', { name: 'Baixar PNG' }));
    await avancar(0);

    expect(baixados).toHaveLength(1);
    expect(baixados[0].nome).toBe('logo-sem-fundo.png');
    expect(baixados[0].blob.type).toBe('image/png');
    const codificacao = registro.codificacoes.find((c) => c.blob === baixados[0].blob)!;
    expect(codificacao).toMatchObject({ largura: 600, altura: 600, tipo: 'image/png' });
    const pixels = contextoDe(codificacao.canvas).colocados.at(-1)!;
    expect(pixelDe(pixels, 0, 0)[3]).toBe(0);
    expect(pixelDe(pixels, 599, 599)).toEqual([200, 100, 50, 255]);
    expect(contextoDe(codificacao.canvas).preenchimentos).toHaveLength(0);
  });

  it('C25: foto de 6000 × 4000, Produto, Transparente → PNG de 4096 × 2731', async () => {
    const baixados = espiarDownloads();
    abrirPagina();
    await chegarAoResultado({ nome: 'grande.jpg', largura: 6000, altura: 4000 });
    fireEvent.click(principal().getByRole('button', { name: 'Baixar' }));
    await avancar(0);

    expect(baixados).toHaveLength(1);
    expect(baixados[0].nome).toBe('grande-sem-fundo.png');
    expect(baixados[0].blob.type).toBe('image/png');
    const codificacao = registro.codificacoes.find((c) => c.blob === baixados[0].blob)!;
    expect(codificacao).toMatchObject({ largura: 4096, altura: 2731, tipo: 'image/png' });
  }, 30_000);

  it('C26: "Baixar" e "Baixar PNG" enviam baixou uma vez por carga da página', async () => {
    espiarDownloads();
    const beacon = ligarMedicao();
    const pagina = abrirPagina();
    await chegarAoResultado({ largura: 40, altura: 30 });
    fireEvent.click(principal().getByRole('button', { name: 'Baixar' }));
    await avancar(0);
    fireEvent.click(principal().getByRole('button', { name: 'Baixar' }));
    await avancar(0);
    const baixou = () => enviados(beacon).filter((e) => e.e === 'baixou');
    expect(baixou()).toEqual([{ f: 'removedor-fundo', e: 'baixou' }]);
    pagina.unmount();

    beacon.mockClear();
    abrirPagina();
    await chegarAoResultado({ tipo: 'Logo', largura: 40, altura: 30 });
    fireEvent.click(principal().getByRole('button', { name: 'Baixar PNG' }));
    await avancar(0);
    expect(baixou()).toEqual([{ f: 'removedor-fundo', e: 'baixou' }]);
  });

  it('C25: o navegador que não gera o arquivo (toBlob sem resultado) mostra o aviso, não conta baixou e deixa tentar de novo', async () => {
    const baixados = espiarDownloads();
    const beacon = ligarMedicao();
    abrirPagina();
    await chegarAoResultado({ largura: 40, altura: 30 });
    const baixou = () => enviados(beacon).filter((e) => e.e === 'baixou');

    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementationOnce((pronto: BlobCallback) => {
      void Promise.resolve().then(() => pronto(null));
    });
    fireEvent.click(principal().getByRole('button', { name: 'Baixar' }));
    await avancar(0);

    expect(baixados).toHaveLength(0);
    expect(principal().getByRole('alert')).toHaveTextContent('Não foi possível gerar o arquivo. Tente baixar de novo.');
    expect(baixou()).toEqual([]);
    expect(resultado()).toBeInTheDocument();

    fireEvent.click(principal().getByRole('button', { name: 'Baixar' }));
    await avancar(0);

    expect(baixados).toHaveLength(1);
    expect(principal().queryByRole('alert')).toBeNull();
    expect(baixou()).toEqual([{ f: 'removedor-fundo', e: 'baixou' }]);
  });

  it('C27: no DOM, a prévia do resultado vem antes da escolha do fundo', async () => {
    abrirPagina();
    await chegarAoResultado({ largura: 40, altura: 30 });
    const grupo = principal().getByRole('radiogroup', { name: 'Fundo' });
    expect(resultado().compareDocumentPosition(grupo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
