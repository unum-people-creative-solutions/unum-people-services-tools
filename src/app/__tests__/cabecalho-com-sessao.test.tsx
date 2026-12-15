import type { ReactElement } from 'react';
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '../page';
import PrivacyPage from '../privacidade/page';
import PortfolioPage from '../portfolio-analises/page';
import ViabilidadePage from '../calculadora-viabilidade/page';
import PrecificacaoPage from '../simulador-precificacao/page';
import QrCodePage from '../gerador-qr-code/page';
import LinkWhatsappPage from '../gerador-link-whatsapp/page';
import CriarContaPage from '../criar-conta/page';
import EntrarPage from '../entrar/page';
import CallbackPage from '../auth/callback/page';
import { apagarSessao } from '@/lib/sessao';

vi.mock('next/image', () => ({
  default: () => null,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

const EMAIL = 'joana@exemplo.com';

const ferramentasDeHoje: Array<[string, () => Promise<ReactElement> | ReactElement]> = [
  ['/', () => <Home />],
  ['/privacidade', () => <PrivacyPage />],
  ['/portfolio-analises', () => <PortfolioPage />],
  ['/calculadora-viabilidade', () => <ViabilidadePage />],
  ['/simulador-precificacao', () => <PrecificacaoPage />],
  ['/gerador-qr-code', () => <QrCodePage />],
  ['/gerador-link-whatsapp', () => <LinkWhatsappPage />],
];

const paginasDoLogin: Array<[string, () => Promise<ReactElement> | ReactElement]> = [
  ['/criar-conta', async () => await CriarContaPage()],
  ['/entrar', () => <EntrarPage />],
  ['/auth/callback', () => <CallbackPage />],
];

let chamadasDeRede: string[];

beforeEach(() => {
  chamadasDeRede = [];
  localStorage.clear();
  sessionStorage.clear();
  apagarSessao();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      chamadasDeRede.push(String(url));
      // só /criar-conta lê o termo de /public/plans; as outras páginas não chamam nada
      return { ok: true, status: 200, json: async () => ({ plans: [] }) };
    }),
  );
  vi.stubGlobal('XMLHttpRequest', vi.fn(() => {
    chamadasDeRede.push('XMLHttpRequest');
  }));
  Object.defineProperty(navigator, 'sendBeacon', {
    configurable: true,
    value: vi.fn((url: string) => {
      chamadasDeRede.push(`sendBeacon ${url}`);
      return true;
    }),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'sendBeacon');
});

function entrar() {
  localStorage.setItem('tools-auth', JSON.stringify({ email: EMAIL, idToken: 'token-1', tenantId: 'conta-a' }));
}

describe('cabeçalho com sessão', () => {
  it('as 10 páginas mostram o e-mail e Sair', async () => {
    const dez = [...ferramentasDeHoje, ...paginasDoLogin];
    expect(dez).toHaveLength(10);
    for (const [caminho, pagina] of dez) {
      localStorage.clear();
      sessionStorage.clear();
      entrar();
      const { unmount } = render(await pagina());
      const cabecalho = within(screen.getAllByRole('banner')[0]);
      expect(cabecalho.getByText(EMAIL), caminho).toBeInTheDocument();
      expect(cabecalho.getByRole('button', { name: 'Sair' }), caminho).toBeInTheDocument();
      expect(cabecalho.queryByRole('link', { name: 'Entrar' }), caminho).toBeNull();
      unmount();
    }
  });
});

describe('as ferramentas de hoje', () => {
  it('as 7 páginas não chamam a rede, com e sem sessão', async () => {
    expect(ferramentasDeHoje).toHaveLength(7);
    for (const comSessao of [false, true]) {
      for (const [caminho, pagina] of ferramentasDeHoje) {
        localStorage.clear();
        apagarSessao();
        if (comSessao) entrar();
        const { unmount } = render(await pagina());
        expect(chamadasDeRede, `${caminho} ${comSessao ? 'com' : 'sem'} sessão`).toEqual([]);
        unmount();
      }
    }
  });
});
