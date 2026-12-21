import { renderToStaticMarkup } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { desenharPdf } from '@/utils/documentos/pdf';
import { baixarArquivo } from '@/utils/qr/arquivo';
import { CHAVE_NEGOCIO, guardar, NEGOCIO_DA_ANA } from '@/test/orcamento';
import { desligarMedicao, enviados, ligarMedicao, URL_USO } from '@/test/medicao';
import { CHAVE_RECIBO, RECIBO_DO_EXEMPLO } from '@/test/recibo';
import RootLayout from '@/app/layout';
import Page from '../page';

vi.mock('next/font/google', () => ({
  Poppins: () => ({ variable: 'font-poppins' }),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('@/utils/documentos/pdf', () => ({ desenharPdf: vi.fn() }));
vi.mock('@/utils/qr/arquivo', async (original) => ({
  ...(await original<typeof import('@/utils/qr/arquivo')>()),
  baixarArquivo: vi.fn(),
}));

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(2026, 11, 19, 10, 0, 0));
  vi.mocked(desenharPdf).mockReset().mockResolvedValue(new Uint8Array([37, 80, 68, 70, 45]));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  desligarMedicao();
});

describe('recibo: sem anúncio e sem rede além da medição (S4 AC 9)', () => {
  it('[C116] usada até o PDF baixado, a página não tem <script> nem anúncio e o único pedido é o sendBeacon da medição', async () => {
    const sendBeacon = ligarMedicao();
    const pedido = vi.fn();
    vi.stubGlobal('fetch', pedido);
    const xhr = vi.fn();
    vi.stubGlobal('XMLHttpRequest', xhr);
    guardar(CHAVE_NEGOCIO, NEGOCIO_DA_ANA);
    guardar(CHAVE_RECIBO, RECIBO_DO_EXEMPLO);
    const { container } = render(<Page />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(baixarArquivo).toHaveBeenCalledTimes(1);

    expect(container.querySelector('script')).toBeNull();
    expect(container.innerHTML).not.toMatch(/adsbygoogle|googlesyndication|ca-pub-|google-adsense-account/i);
    expect(pedido).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
    expect(sendBeacon.mock.calls.map(([url]) => url)).toEqual([URL_USO, URL_USO]);
    expect(enviados(sendBeacon).map((e) => `${e.f}:${e.e}`)).toEqual(['recibo:visita', 'recibo:baixou']);
  });

  it('[C116] o layout raiz segue sem anúncio', () => {
    const html = renderToStaticMarkup(<RootLayout>{null}</RootLayout>);
    expect(html).not.toMatch(/adsbygoogle|googlesyndication|ca-pub-|google-adsense-account/i);
  });
});
