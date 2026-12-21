import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Page from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

afterEach(cleanup);

describe('recibo: o link na página do gerador de orçamento (S3 AC 6)', () => {
  it('[C99] a linha "O cliente pagou? Faça o recibo:" com o link "Gerador de recibo" vem antes do guia do orçamento', () => {
    render(<Page />);
    const linha = screen.getByText('O cliente pagou? Faça o recibo:');
    const link = screen.getByRole('link', { name: 'Gerador de recibo' });
    expect(link).toHaveAttribute('href', '/gerador-de-recibo');
    expect(linha.contains(link) || linha.parentElement?.contains(link)).toBe(true);
    const guia = screen.getByText('Como fazer um orçamento que o cliente aprova');
    expect(linha.compareDocumentPosition(guia) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
