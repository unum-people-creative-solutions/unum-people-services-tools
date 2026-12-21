import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { digitar, fixarHoje } from '@/test/orcamento';
import { canvasQueAnota, quadroDaAssinatura, traco } from '@/test/quadro';
import { abrir } from '@/test/recibo';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

// Conta quantas vezes o módulo `pdf-lib` é carregado: a fábrica do mock roda quando alguém o importa.
const carregado = vi.hoisted(() => ({ vezes: 0 }));
vi.mock('pdf-lib', async (original) => {
  carregado.vezes++;
  return await original<typeof import('pdf-lib')>();
});

const area = () => screen.getByRole('region', { name: 'Seu recibo' });
const baixar = () => within(area()).getByRole('button', { name: /Baixar PDF|Preparando o PDF…/ });
const esperar = (ms: number) => act(() => new Promise((resolver) => setTimeout(resolver, ms)));

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const RAIZ = path.resolve(__dirname, '../../../..');
/** Os arquivos de código de `src/`, fora dos testes e do apoio deles. */
function codigoDoSrc(pasta = path.join(RAIZ, 'src')): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = path.join(pasta, nome);
    if (statSync(caminho).isDirectory()) return nome === '__tests__' || caminho === path.join(RAIZ, 'src', 'test') ? [] : codigoDoSrc(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

describe('recibo: o pdf-lib é carregado só na hora de desenhar (door 3)', () => {
  it('[C54] a página vazia, o quase pronto, a assinatura e o pronto antes dos 600 ms não carregam; o primeiro desenho carrega uma vez só', async () => {
    canvasQueAnota();
    abrir();
    await esperar(700);
    expect(carregado.vezes).toBe(0);

    // Um passo antes do pronto: falta só "Referente a". A assinatura também não carrega.
    digitar('Nome do negócio', 'Ateliê da Ana');
    digitar('Nome de quem pagou', 'Maria');
    digitar('Valor recebido', '150');
    traco(quadroDaAssinatura(), [[10, 10], [30, 40], [60, 20]]);
    await esperar(700);
    expect(carregado.vezes).toBe(0);

    digitar('Referente a', 'Conserto');
    await esperar(400);
    expect(carregado.vezes).toBe(0);

    await waitFor(() => expect(baixar()).toHaveTextContent('Baixar PDF'), { timeout: 10_000 });
    expect(baixar()).toBeEnabled();
    expect(carregado.vezes).toBe(1);

    // O segundo desenho usa o módulo já carregado.
    digitar('Nome de quem pagou', 'Maria Souza');
    expect(baixar()).toHaveTextContent('Preparando o PDF…');
    await waitFor(() => expect(baixar()).toHaveTextContent('Baixar PDF'), { timeout: 10_000 });
    expect(carregado.vezes).toBe(1);
  }, 20_000);

  it('[C54] nenhum arquivo de src/ (fora dos testes) importa pdf-lib de forma estática; o recibo chega a ele só pelo import() da base', () => {
    const arquivos = codigoDoSrc();
    expect(arquivos.some((a) => a.endsWith(path.join('gerador-de-recibo', 'ReciboView.tsx')))).toBe(true);
    const estatico = /(^|\n)\s*(import|export)\b[^;]*?from\s*['"]pdf-lib['"]|(^|\n)\s*import\s*['"]pdf-lib['"]|require\(\s*['"]pdf-lib['"]\s*\)/;
    expect(arquivos.filter((arquivo) => estatico.test(readFileSync(arquivo, 'utf8')))).toEqual([]);
    const comDinamico = arquivos.filter((arquivo) => /import\(\s*['"]pdf-lib['"]\s*\)/.test(readFileSync(arquivo, 'utf8')));
    expect(comDinamico.map((a) => path.relative(RAIZ, a))).toEqual(['src/utils/documentos/pdf.ts']);
  });
});
