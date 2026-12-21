import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PrivacyPage from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/privacidade',
}));

describe('orcamento: a privacidade (S4 AC 8)', () => {
  it('[C111] diz o que fica guardado do orçamento e o que contamos', () => {
    render(<PrivacyPage />);
    expect(
      screen.getByText(
        'os dados do seu negócio, com o logo, e o último orçamento que você montou, com os dados do cliente. Para apagar, use o botão "Apagar tudo deste aparelho" no gerador de orçamento;',
      ),
    ).toBeInTheDocument();
    expect(document.body.textContent).toContain(
      'copia ou testa um link do WhatsApp, baixa ou compartilha um orçamento ou um recibo, copia uma assinatura de e-mail',
    );
  });
});
