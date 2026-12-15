import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = path.resolve(__dirname, '../../..');

describe('UpLoader copiado', () => {
  it('os 4 arquivos existem e o componente cita identity/loader/up-loader.html', () => {
    for (const arquivo of [
      'src/components/UpLoader.tsx',
      'src/components/UpLoader.css',
      'src/components/UpLoader.test.tsx',
      'public/logo-up-loader.webp',
    ]) {
      expect(existsSync(path.join(RAIZ, arquivo)), arquivo).toBe(true);
    }
    const componente = readFileSync(path.join(RAIZ, 'src/components/UpLoader.tsx'), 'utf8');
    expect(componente).toContain('identity/loader/up-loader.html');
  });
});
