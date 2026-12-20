import { describe, it, expect } from 'vitest';
import { CAMPOS_VAZIOS, validarCampos, type Campos } from '../campos';
import { textoDaAssinatura } from '../texto';

const ANA: Campos = {
  ...CAMPOS_VAZIOS,
  nome: 'Ana Souza',
  cargo: 'Confeiteira',
  empresa: 'Doces da Ana',
  frase: 'Encomendas com 2 dias de antecedência.',
  whatsapp: '(11) 98765-4321',
  email: 'contato@docesdaana.com.br',
  site: 'unumbio.app/docesdaana',
  endereco: 'Rua das Flores, 120 - Centro, Campinas - SP',
  instagram: '@docesdaana',
};

const texto = (campos: Campos) => textoDaAssinatura(validarCampos(campos).dados);

describe('O texto puro da assinatura (S2 AC 1)', () => {
  it('[C59] com os dados de Ana Souza tem uma linha por dado, na ordem do plano', () => {
    expect(texto(ANA).split('\n')).toEqual([
      'Ana Souza',
      'Confeiteira · Doces da Ana',
      'WhatsApp (11) 98765-4321',
      'E-mail contato@docesdaana.com.br',
      'Site unumbio.app/docesdaana',
      'Rua das Flores, 120 - Centro, Campinas - SP',
      'Instagram https://instagram.com/docesdaana',
      'Encomendas com 2 dias de antecedência.',
    ]);
  });

  it('[C59] telefone fixo e as outras redes também têm a sua linha, na ordem da assinatura', () => {
    const linhas = texto({
      ...ANA,
      telefone: '1134567890',
      facebook: 'facebook.com/docesdaana',
      linkedin: 'linkedin.com/in/anasouza',
      tiktok: '@docesdaana',
      youtube: 'youtube.com/@docesdaana',
    }).split('\n');
    expect(linhas).toEqual([
      'Ana Souza',
      'Confeiteira · Doces da Ana',
      'WhatsApp (11) 98765-4321',
      'Telefone (11) 3456-7890',
      'E-mail contato@docesdaana.com.br',
      'Site unumbio.app/docesdaana',
      'Rua das Flores, 120 - Centro, Campinas - SP',
      'Instagram https://instagram.com/docesdaana',
      'Facebook https://facebook.com/docesdaana',
      'LinkedIn https://linkedin.com/in/anasouza',
      'TikTok https://www.tiktok.com/@docesdaana',
      'YouTube https://youtube.com/@docesdaana',
      'Encomendas com 2 dias de antecedência.',
    ]);
  });

  it('[C59] só o nome dá uma linha só, só cargo ou só empresa sai sem " · ", e campo inválido fica fora', () => {
    expect(texto({ ...CAMPOS_VAZIOS, nome: 'Ana Souza' })).toBe('Ana Souza');
    expect(texto({ ...CAMPOS_VAZIOS, nome: 'Ana', cargo: 'Confeiteira' })).toBe('Ana\nConfeiteira');
    expect(texto({ ...CAMPOS_VAZIOS, nome: 'Ana', empresa: 'Doces da Ana' })).toBe('Ana\nDoces da Ana');
    expect(texto({ ...CAMPOS_VAZIOS, nome: 'Ana', whatsapp: '(11) 3456-7890', email: 'contato@docesdaana' })).toBe('Ana');
  });

  it('[C59] sem nome o texto é vazio, e o texto digitado não é escapado (é texto puro)', () => {
    expect(texto({ ...ANA, nome: '  ' })).toBe('');
    expect(texto({ ...CAMPOS_VAZIOS, nome: '<b>Ana</b> & "Cia"' })).toBe('<b>Ana</b> & "Cia"');
  });
});
