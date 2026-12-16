import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const raiz = process.cwd();
const VARIAVEIS = [
  'NEXT_PUBLIC_API_URL',
  'NEXT_PUBLIC_COGNITO_HOSTED_UI_DOMAIN',
  'NEXT_PUBLIC_COGNITO_TOOLS_CLIENT_ID',
  'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
];

describe('ambiente documentado', () => {
  it('o README lista as 4 variáveis', () => {
    const readme = readFileSync(join(raiz, 'README.md'), 'utf8');
    for (const nome of VARIAVEIS) expect(readme).toContain(`\`${nome}\``);
  });

  it('o .env.example traz as 4 variáveis sem valor', () => {
    const linhas = readFileSync(join(raiz, '.env.example'), 'utf8')
      .split('\n')
      .filter((linha) => linha.trim() !== '' && !linha.startsWith('#'));
    expect(linhas).toEqual(VARIAVEIS.map((nome) => `${nome}=`));
  });

  it('o .env.example não é ignorado pelo git', () => {
    // `git check-ignore` sai com 1 quando o caminho NÃO é ignorado.
    let ignorado = true;
    try {
      execFileSync('git', ['check-ignore', '-q', '.env.example'], { cwd: raiz });
    } catch (erro) {
      ignorado = (erro as { status?: number }).status !== 1;
    }
    expect(ignorado).toBe(false);
  });
});
