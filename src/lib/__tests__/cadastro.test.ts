import { describe, expect, it } from 'vitest';
import { mensagemDaRecusa, validarCadastro } from '../cadastro';

const certo = { nome: 'Joana', email: 'joana@exemplo.com', aceite: true, turnstile: 'token' };

describe('validarCadastro', () => {
  it('um aviso por campo errado e nenhum com os campos certos', () => {
    expect(validarCadastro(certo)).toEqual({});
    expect(validarCadastro({ ...certo, nome: 'J' })).toEqual({ nome: 'Dê um nome de 2 a 60 caracteres.' });
    expect(validarCadastro({ ...certo, email: 'joana@' })).toEqual({ email: 'Informe um e-mail válido.' });
    expect(validarCadastro({ ...certo, aceite: false })).toEqual({
      aceite_termo: 'Aceite os termos de uso para criar a conta.',
    });
    expect(validarCadastro({ ...certo, turnstile: '' })).toEqual({
      turnstile_token: 'Confirme que você não é um robô.',
    });
    expect(validarCadastro({ nome: 'J', email: 'joana@', aceite: false, turnstile: '' })).toEqual({
      nome: 'Dê um nome de 2 a 60 caracteres.',
      email: 'Informe um e-mail válido.',
      aceite_termo: 'Aceite os termos de uso para criar a conta.',
      turnstile_token: 'Confirme que você não é um robô.',
    });
  });

  it('nome de 1 e 61 recusado, de 2 e 60 aceito, sem contar os espaços das pontas', () => {
    const avisoDoNome = (nome: string) => validarCadastro({ ...certo, nome }).nome;
    expect(avisoDoNome('a')).toBe('Dê um nome de 2 a 60 caracteres.');
    expect(avisoDoNome('a'.repeat(61))).toBe('Dê um nome de 2 a 60 caracteres.');
    expect(avisoDoNome('ab')).toBeUndefined();
    expect(avisoDoNome('a'.repeat(60))).toBeUndefined();
    // os espaços das pontas não contam
    expect(avisoDoNome('  a  ')).toBe('Dê um nome de 2 a 60 caracteres.');
    expect(avisoDoNome(`  ${'a'.repeat(60)}  `)).toBeUndefined();
    expect(avisoDoNome('')).toBe('Dê um nome de 2 a 60 caracteres.');
  });

  it('e-mail joana@ recusado e joana@exemplo.com aceito', () => {
    const avisoDoEmail = (email: string) => validarCadastro({ ...certo, email }).email;
    expect(avisoDoEmail('joana@')).toBe('Informe um e-mail válido.');
    expect(avisoDoEmail('joana@exemplo.com')).toBeUndefined();
    expect(avisoDoEmail('  joana@exemplo.com  ')).toBeUndefined();
    expect(avisoDoEmail('joana exemplo@x.com')).toBe('Informe um e-mail válido.');
    expect(avisoDoEmail('')).toBe('Informe um e-mail válido.');
  });
});

const AVISO_ROBO = 'Não foi possível confirmar que você não é um robô. Tente de novo.';
const FALHA = 'Não foi possível criar a sua conta. Tente de novo.';

describe('mensagemDaRecusa', () => {
  it('as 10 recusas da API', () => {
    const recusas: Array<[string, number | null, unknown, string]> = [
      ['409 email_ja_tem_conta', 409, { error: 'email_ja_tem_conta' }, 'Esse e-mail já tem conta na Unum. Entre com ele.'],
      ['429', 429, {}, 'Muitos cadastros hoje. Tente amanhã.'],
      ['403', 403, { error: 'turnstile_invalido' }, AVISO_ROBO],
      ['400 nome', 400, { error: 'cadastro_invalido', campo: 'nome' }, 'Dê um nome de 2 a 60 caracteres.'],
      ['400 email', 400, { error: 'cadastro_invalido', campo: 'email' }, 'Informe um e-mail válido.'],
      [
        '400 aceite_termo',
        400,
        { error: 'cadastro_invalido', campo: 'aceite_termo' },
        'Aceite os termos de uso para criar a conta.',
      ],
      [
        '400 turnstile_token',
        400,
        { error: 'cadastro_invalido', campo: 'turnstile_token' },
        'Confirme que você não é um robô.',
      ],
      ['404 recurso_desligado', 404, { error: 'recurso_desligado' }, 'O cadastro no Tools ainda não está aberto.'],
      ['500', 500, { error: 'erro_interno' }, FALHA],
      ['falha de rede', null, undefined, FALHA],
    ];
    expect(recusas).toHaveLength(10);
    for (const [nome, status, corpo, mensagem] of recusas) {
      expect(mensagemDaRecusa(status, corpo), nome).toBe(mensagem);
    }
  });

  it('o que a API não nomeia cai na mensagem de falha', () => {
    expect(mensagemDaRecusa(400, { campo: 'usuario' })).toBe(FALHA);
    expect(mensagemDaRecusa(400, undefined)).toBe(FALHA);
    expect(mensagemDaRecusa(404, { error: 'outra' })).toBe(FALHA);
    expect(mensagemDaRecusa(409, { error: 'outra' })).toBe(FALHA);
    expect(mensagemDaRecusa(502, null)).toBe(FALHA);
  });
});
