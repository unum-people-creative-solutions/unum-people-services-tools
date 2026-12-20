import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = path.resolve(__dirname, '../../../..');
const pacote = JSON.parse(readFileSync(path.join(RAIZ, 'package.json'), 'utf8')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

/** Os arquivos de código de `src/`, fora dos testes e do apoio deles. */
function codigoDoSrc(pasta = path.join(RAIZ, 'src')): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = path.join(pasta, nome);
    if (statSync(caminho).isDirectory()) return nome === '__tests__' || caminho === path.join(RAIZ, 'src', 'test') ? [] : codigoDoSrc(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

describe('orcamento: a dependência do PDF (door 3)', () => {
  it('[C54] o package.json tem pdf-lib em ^1.17.1 e nenhuma outra biblioteca de PDF ou de fonte', () => {
    expect(pacote.dependencies?.['pdf-lib']).toBe('^1.17.1');
    const todas = { ...pacote.dependencies, ...pacote.devDependencies };
    for (const proibida of ['jspdf', 'html2canvas', '@pdf-lib/fontkit', 'pdfmake', 'pdfkit']) {
      expect(todas, proibida).not.toHaveProperty(proibida);
    }
  });

  it('[C54] nenhum arquivo de src/ (fora dos testes) importa pdf-lib de forma estática, e algum o importa com import()', () => {
    const arquivos = codigoDoSrc();
    expect(arquivos.length).toBeGreaterThan(10);
    const estatico = /(^|\n)\s*(import|export)\b[^;]*?from\s*['"]pdf-lib['"]|(^|\n)\s*import\s*['"]pdf-lib['"]|require\(\s*['"]pdf-lib['"]\s*\)/;
    const comEstatico = arquivos.filter((arquivo) => estatico.test(readFileSync(arquivo, 'utf8')));
    expect(comEstatico).toEqual([]);
    const comDinamico = arquivos.filter((arquivo) => /import\(\s*['"]pdf-lib['"]\s*\)/.test(readFileSync(arquivo, 'utf8')));
    expect(comDinamico.map((a) => path.relative(RAIZ, a))).toEqual(['src/utils/documentos/pdf.ts']);
  });
});
