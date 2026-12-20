import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Page from '../page';

describe('orcamento: o simulador leva ao gerador de orçamento (S3 AC 6)', () => {
  it('[C96] a linha com o link vem antes do recolhível "Como funciona esta conta"', () => {
    render(<Page />);
    const frase = screen.getByText(/Já tem o preço\? Monte o orçamento para o cliente:/);
    const link = screen.getByRole('link', { name: 'Gerador de orçamento' });
    expect(link).toHaveAttribute('href', '/gerador-de-orcamento');
    expect(frase.contains(link) || frase.parentElement?.contains(link)).toBe(true);
    const recolhivel = screen.getByText('Como funciona esta conta').closest('details') as HTMLElement;
    expect(link.compareDocumentPosition(recolhivel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
