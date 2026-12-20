import { describe, expect, it } from 'vitest';
import { lerNegocioDoTexto, NEGOCIO_PADRAO } from '../negocio';

const LOGO = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', largura: 400, altura: 120 };
const ler = (valor: unknown) => lerNegocioDoTexto(typeof valor === 'string' ? valor : JSON.stringify(valor));

describe('orcamento: leitura tolerante do negócio (S1 AC 16)', () => {
  it('[C41] o padrão é o do door 2: textos vazios e logo null', () => {
    expect(NEGOCIO_PADRAO).toEqual({ nome: '', documento: '', telefone: '', email: '', endereco: '', pix: '', logo: null });
    expect(lerNegocioDoTexto(null)).toEqual(NEGOCIO_PADRAO);
  });

  it('[C41] um negócio inteiro e válido volta como está', () => {
    const inteiro = {
      nome: 'Ateliê da Ana',
      documento: '12345678000190',
      telefone: '11987654321',
      email: 'ana@ateliedaana.com.br',
      endereco: 'Rua das Flores, 120',
      pix: 'ana@ateliedaana.com.br',
      logo: LOGO,
    };
    expect(ler(inteiro)).toEqual(inteiro);
  });

  it.each([['{'], ['null'], ['5'], ['[]']])('[C41] %s abre o negócio vazio', (texto) => {
    expect(ler(texto)).toEqual(NEGOCIO_PADRAO);
  });

  it('[C41] campo de texto que não é texto vira vazio, sem tirar os outros', () => {
    expect(ler({ nome: 'Ana', email: 5, pix: null })).toEqual({ ...NEGOCIO_PADRAO, nome: 'Ana' });
  });

  it.each([
    ['dataUrl que não começa por data:image/png;base64,', { ...LOGO, dataUrl: 'data:image/jpeg;base64,AAAA' }],
    ['dataUrl que não é texto', { ...LOGO, dataUrl: 5 }],
    ['largura acima de 400', { ...LOGO, largura: 401 }],
    ['altura acima de 400', { ...LOGO, altura: 401 }],
    ['largura 0', { ...LOGO, largura: 0 }],
    ['largura que não é número', { ...LOGO, largura: '400' }],
    ['logo que não é objeto', 'logo'],
  ])('[C41] logo com %s vira null', (_nome, logo) => {
    expect(ler({ nome: 'Ana', logo }).logo).toBeNull();
    expect(ler({ nome: 'Ana', logo }).nome).toBe('Ana');
  });

  it('[C41] logo de 400 × 400, no limite, é mantido', () => {
    const logo = { ...LOGO, largura: 400, altura: 400 };
    expect(ler({ logo }).logo).toEqual(logo);
  });
});
