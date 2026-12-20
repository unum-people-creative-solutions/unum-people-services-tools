import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('Sitemap (S4 AC 3)', () => {
  it('[C84] traz /gerador-assinatura-email com changefreq monthly e priority 0.8', () => {
    const sitemap = readFileSync(path.join(process.cwd(), 'public/sitemap.xml'), 'utf8');
    const entradas = sitemap.match(/<url>[\s\S]*?<\/url>/g) ?? [];
    const entrada = entradas.filter((e) => e.includes('<loc>https://tools.unumpeople.com.br/gerador-assinatura-email</loc>'));
    expect(entrada).toHaveLength(1);
    expect(entrada[0]).toContain('<changefreq>monthly</changefreq>');
    expect(entrada[0]).toContain('<priority>0.8</priority>');
  });
});
