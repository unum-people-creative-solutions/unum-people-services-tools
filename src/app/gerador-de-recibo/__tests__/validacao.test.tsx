import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { campo, digitar, digitarESair, fixarHoje } from '@/test/orcamento';
import { abrir } from '@/test/recibo';
import { motivoDoNumero } from '@/utils/whatsapp';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => {
  window.localStorage.clear();
  fixarHoje();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const CAMPOS_DE_DOCUMENTO = ['CPF ou CNPJ (opcional)', 'CPF ou CNPJ de quem pagou (opcional)'];
const CAMPOS_DE_WHATSAPP = ['WhatsApp (opcional)', 'WhatsApp de quem pagou (opcional)'];
const MENSAGEM_DO_DOCUMENTO = 'CPF tem 11 números e CNPJ tem 14.';

describe('recibo: os erros da base nos campos do negócio e de quem pagou (S1 AC 6)', () => {
  describe.each(CAMPOS_DE_DOCUMENTO)('"%s"', (rotulo) => {
    it.each(['1234567890', '123456789012', '1234567890123', '123456789012345'])(
      '[C22] com %s dígitos tantos erra ao sair do campo',
      (digitos) => {
        abrir();
        digitar(rotulo, digitos);
        expect(screen.queryByText(MENSAGEM_DO_DOCUMENTO)).not.toBeInTheDocument();
        fireEvent.blur(campo(rotulo));
        expect(screen.getByText(MENSAGEM_DO_DOCUMENTO)).toBeInTheDocument();
        expect(campo(rotulo)).toHaveAttribute('aria-invalid', 'true');
      },
    );

    it.each(['12345678909', '12345678000190'])('[C22] com %s não mostra a mensagem', (digitos) => {
      abrir();
      digitarESair(rotulo, digitos);
      expect(screen.queryByText(MENSAGEM_DO_DOCUMENTO)).not.toBeInTheDocument();
      expect(campo(rotulo)).not.toHaveAttribute('aria-invalid');
    });
  });

  describe.each(CAMPOS_DE_WHATSAPP)('"%s"', (rotulo) => {
    it.each(['123', '(11) 98765-43210', '00198765432', '11 88765-4321'])('[C23] "%s" mostra a mensagem do motivoDoNumero', (numero) => {
      const mensagem = motivoDoNumero(numero) as string;
      expect(mensagem).toBeTruthy();
      abrir();
      digitarESair(rotulo, numero);
      expect(screen.getByText(mensagem)).toBeInTheDocument();
      expect(campo(rotulo)).toHaveAttribute('aria-invalid', 'true');
    });

    it.each(['(11) 98765-4321', '1134567890', ''])('[C23] "%s" não mostra erro', (numero) => {
      abrir();
      digitarESair(rotulo, numero);
      expect(campo(rotulo)).not.toHaveAttribute('aria-invalid');
    });
  });

  it.each(['ana@', 'ana'])('[C24] o e-mail "%s" mostra "Confira o e-mail." ao sair do campo', (email) => {
    abrir();
    digitar('E-mail (opcional)', email);
    expect(screen.queryByText('Confira o e-mail.')).not.toBeInTheDocument();
    fireEvent.blur(campo('E-mail (opcional)'));
    expect(screen.getByText('Confira o e-mail.')).toBeInTheDocument();
    expect(campo('E-mail (opcional)')).toHaveAttribute('aria-invalid', 'true');
  });

  it.each(['ana@ateliedaana.com.br', ''])('[C24] o e-mail "%s" não mostra erro', (email) => {
    abrir();
    digitarESair('E-mail (opcional)', email);
    expect(screen.queryByText('Confira o e-mail.')).not.toBeInTheDocument();
  });

  it('[C15] o número do recibo vazio mostra "Use um número de 1 a 999999." ao sair do campo', () => {
    abrir();
    digitarESair('Recibo nº', '');
    expect(screen.getByText('Use um número de 1 a 999999.')).toBeInTheDocument();
    expect(campo('Recibo nº')).toHaveAttribute('aria-invalid', 'true');
    digitar('Recibo nº', '8');
    expect(screen.queryByText('Use um número de 1 a 999999.')).not.toBeInTheDocument();
  });

  it('[C15] a data do pagamento apagada mostra "Escolha a data." ao sair do campo', () => {
    abrir();
    digitarESair('Data do pagamento', '');
    expect(screen.getByText('Escolha a data.')).toBeInTheDocument();
    expect(campo('Data do pagamento')).toHaveAttribute('aria-invalid', 'true');
  });
});
