import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PrivacyPage from '../page';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/privacidade',
}));

describe('recibo: a privacidade (S4 AC 8)', () => {
  it('[C115] diz o que fica guardado do recibo e que a medição conta recibos', () => {
    render(<PrivacyPage />);
    expect(
      screen.getByText(
        'o último recibo que você fez, com os dados de quem pagou, a cidade e o nome de quem assina. A assinatura feita na tela não fica guardada. Para apagar, use o botão "Apagar tudo deste aparelho" no gerador de recibo;',
      ),
    ).toBeInTheDocument();
    expect(document.body.textContent).toContain('baixa ou compartilha um orçamento ou um recibo, copia uma assinatura de e-mail');
  });
});
