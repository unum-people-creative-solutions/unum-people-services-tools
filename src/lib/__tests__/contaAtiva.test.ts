import { describe, expect, it } from 'vitest';
import { escolherContaAtiva } from '../contaAtiva';

const a = { id: 'conta-a' };
const b = { id: 'conta-b' };
const c = { id: 'conta-c' };

describe('escolherContaAtiva', () => {
  it('os 5 exemplos da ordem', () => {
    const contas = [a, b, c];
    // 1. a guardada, se está na lista
    expect(escolherContaAtiva({ contas, guardada: 'conta-b', doToken: 'conta-c' })).toEqual(b);
    // 2. a guardada que saiu da lista cai para a do token
    expect(escolherContaAtiva({ contas, guardada: 'conta-x', doToken: 'conta-c' })).toEqual(c);
    // 3. sem guardada, a do token
    expect(escolherContaAtiva({ contas, guardada: null, doToken: 'conta-c' })).toEqual(c);
    // 4. a do token que não está na lista cai para a primeira
    expect(escolherContaAtiva({ contas, guardada: null, doToken: 'conta-x' })).toEqual(a);
    // 5. sem contas, null
    expect(escolherContaAtiva({ contas: [], guardada: 'conta-b', doToken: 'conta-c' })).toBeNull();
  });
});
