import { fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Page from '../page';
import { desligarMedicao, enviados, ligarMedicao } from '@/test/medicao';
import { chegarAoResultado, desmontarPagina, escolherFoto, prepararPagina, principal } from '@/test/removedor';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

let sendBeacon: ReturnType<typeof ligarMedicao>;
beforeEach(() => {
  prepararPagina();
  sendBeacon = ligarMedicao();
  // `ligarMedicao` desfaz os stubs do `prepararPagina` ao desligar; aqui só soma o dublê do beacon.
  vi.stubGlobal('fetch', globalThis.fetch);
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: new URL('https://tools.unumpeople.com.br/removedor-de-fundo'),
  });
});
afterEach(() => {
  desligarMedicao();
  desmontarPagina();
});

const eventos = () => enviados(sendBeacon).map((x) => x.e);

describe('removedor de fundo: medição', () => {
  it('C51: visita, comecou, resultado, guia e convite saem uma vez cada, para removedor-fundo', async () => {
    render(<Page />);
    expect(eventos()).toEqual(['visita']);

    await escolherFoto('a.jpg');
    await escolherFoto('b.jpg');
    expect(eventos()).toEqual(['visita', 'comecou']);

    const resumo = principal().getByText('Como tirar uma boa foto para recortar');
    const detalhes = resumo.closest('details') as HTMLDetailsElement;
    detalhes.open = true;
    fireEvent(detalhes, new Event('toggle'));
    detalhes.open = false;
    fireEvent(detalhes, new Event('toggle'));
    detalhes.open = true;
    fireEvent(detalhes, new Event('toggle'));

    const convite = principal().getByRole('link', { name: 'Criar minha página' });
    convite.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(convite);
    fireEvent.click(convite);

    expect(eventos()).toEqual(['visita', 'comecou', 'guia', 'convite']);
    expect(enviados(sendBeacon).every((x) => x.f === 'removedor-fundo')).toBe(true);
  });

  it('C51: o resultado sai quando o estado chega a pronto, uma vez', async () => {
    render(<Page />);
    await chegarAoResultado();
    expect(eventos()).toEqual(['visita', 'comecou', 'resultado']);
    fireEvent.click(principal().getByRole('button', { name: 'Outra imagem' }));
    expect(eventos().filter((e) => e === 'resultado')).toHaveLength(1);
  });
});
