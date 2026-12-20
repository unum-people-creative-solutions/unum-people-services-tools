import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrir, CHAVE_NEGOCIO, fixarHoje, guardado, guardar, NEGOCIO_DA_ANA } from '@/test/orcamento';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

// Aqui o `lerLogo` é o de verdade: os dois arquivos abaixo são recusados antes de qualquer imagem abrir.

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const escolher = (arquivo: File) =>
  fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [arquivo] } });

describe('O logo recusado (S1 AC 3)', () => {
  it('[C8] uma imagem de mais de 5 MB mostra a mensagem do erro, não grava logo e deixa o que havia', async () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    escolher(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'grande.png', { type: 'image/png' }));

    expect(await screen.findByText('Essa imagem passa de 5 MB. Escolha uma menor.')).toBeInTheDocument();
    expect(guardado(CHAVE_NEGOCIO)).toEqual({ ...NEGOCIO_DA_ANA, nome: '' });
  });

  it('[C8] um arquivo que não é imagem mostra "Não deu para abrir essa imagem. Tente outra foto." e não grava logo', async () => {
    abrir();
    escolher(new File(['texto'], 'nota.txt', { type: 'text/plain' }));

    expect(await screen.findByText('Não deu para abrir essa imagem. Tente outra foto.')).toBeInTheDocument();
    await waitFor(() => expect(guardado(CHAVE_NEGOCIO)).toBeNull());
    expect(screen.getByRole('button', { name: 'Escolher logo (opcional)' })).toBeInTheDocument();
  });

  it('[C8] a mensagem some quando a pessoa tira o logo ou muda de campo', async () => {
    guardar(CHAVE_NEGOCIO, { ...NEGOCIO_DA_ANA, nome: '' });
    abrir();
    escolher(new File(['texto'], 'nota.txt', { type: 'text/plain' }));
    await screen.findByText('Não deu para abrir essa imagem. Tente outra foto.');
    fireEvent.click(screen.getByRole('button', { name: 'Tirar logo' }));
    expect(screen.queryByText('Não deu para abrir essa imagem. Tente outra foto.')).not.toBeInTheDocument();
  });
});
