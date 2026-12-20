import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AssinaturaView from '../AssinaturaView';
import { NOMES_DOS_CAMPOS } from '@/utils/assinatura/campos';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const CHAVE = 'tools-assinatura-email:v1';

const ROTULOS: Record<(typeof NOMES_DOS_CAMPOS)[number], string> = {
  nome: 'Nome',
  cargo: 'Cargo ou profissão (opcional)',
  empresa: 'Empresa ou negócio (opcional)',
  frase: 'Frase (opcional)',
  whatsapp: 'WhatsApp (opcional)',
  telefone: 'Telefone fixo (opcional)',
  email: 'E-mail (opcional)',
  site: 'Site ou página (opcional)',
  endereco: 'Endereço (opcional)',
  instagram: 'Instagram',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  imagemUrl: 'Endereço da imagem',
};

const VALORES: Record<(typeof NOMES_DOS_CAMPOS)[number], string> = {
  nome: 'Ana Souza',
  cargo: 'Confeiteira',
  empresa: 'Doces da Ana',
  frase: 'Encomendas com 2 dias de antecedência.',
  whatsapp: '(11) 98765-4321',
  telefone: '(11) 3456-7890',
  email: 'contato@docesdaana.com.br',
  site: 'unumbio.app/docesdaana',
  endereco: 'Rua das Flores, 120 - Centro, Campinas - SP',
  instagram: '@docesdaana',
  facebook: 'facebook.com/docesdaana',
  linkedin: 'linkedin.com/in/anasouza',
  tiktok: '@docesdaana',
  youtube: 'youtube.com/@docesdaana',
  imagemUrl: 'https://docesdaana.com.br/logo.png',
};

const campo = (rotulo: string) => screen.getByLabelText(rotulo) as HTMLInputElement;
const digitar = (rotulo: string, valor: string) => fireEvent.change(campo(rotulo), { target: { value: valor } });
const escolher = (nome: string) => fireEvent.click(screen.getByRole('radio', { name: nome }));
const marcado = (nome: string) => (screen.getByRole('radio', { name: nome }) as HTMLInputElement).checked;
const botao = (nome: string) => screen.getByRole('button', { name: nome });
const guardado = () => {
  const texto = window.localStorage.getItem(CHAVE);
  return texto === null ? null : JSON.parse(texto);
};
const guardar = (valor: unknown) =>
  window.localStorage.setItem(CHAVE, typeof valor === 'string' ? valor : JSON.stringify(valor));

/** Abre a página e deixa visíveis os campos de "Outras redes" e o do endereço da imagem. */
function abrirComTudoVisivel() {
  render(<AssinaturaView />);
  fireEvent.click(screen.getByText('Outras redes'));
  escolher('Imagem da internet');
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Gravar o door 4 (S3 AC 1)', () => {
  it('[C71] depois de digitar, o valor é o JSON do door 4 e nenhuma outra chave', () => {
    abrirComTudoVisivel();
    for (const nome of NOMES_DOS_CAMPOS) digitar(ROTULOS[nome], VALORES[nome]);
    escolher('Empilhado');
    escolher('Rosa');
    const valor = guardado();
    expect(Object.keys(valor).sort()).toEqual(['campos', 'cor', 'imagem', 'modelo']);
    expect(Object.keys(valor.campos).sort()).toEqual([...NOMES_DOS_CAMPOS].sort());
    expect(valor.campos).toEqual(VALORES);
    expect(valor.modelo).toBe('empilhado');
    expect(valor.cor).toBe('#a3195b');
    expect(valor.imagem).toBe('internet');
  });

  it.each(NOMES_DOS_CAMPOS.map((nome) => [nome]))('[C72] mudar o campo %s grava o door 4', (nome) => {
    abrirComTudoVisivel();
    window.localStorage.clear();
    digitar(ROTULOS[nome], VALORES[nome]);
    expect(guardado().campos[nome]).toBe(VALORES[nome]);
  });

  it('[C72] escolher o modelo grava o door 4', () => {
    render(<AssinaturaView />);
    escolher('Compacto');
    expect(guardado().modelo).toBe('compacto');
  });

  it('[C72] escolher a cor grava o door 4', () => {
    render(<AssinaturaView />);
    escolher('Verde');
    expect(guardado().cor).toBe('#0b5d3b');
  });

  it('[C72] escolher a imagem grava o door 4', () => {
    render(<AssinaturaView />);
    escolher('Sem imagem');
    expect(guardado().imagem).toBe('nenhuma');
  });
});

describe('Restaurar (S3 AC 2 e 3)', () => {
  it('[C73] volta com os 15 campos, o modelo, a cor e a imagem, e a prévia pronta com nome válido', () => {
    guardar({ campos: VALORES, modelo: 'compacto', cor: '#a3195b', imagem: 'internet' });
    render(<AssinaturaView />);
    fireEvent.click(screen.getByText('Outras redes'));
    for (const nome of NOMES_DOS_CAMPOS) expect(campo(ROTULOS[nome]).value).toBe(VALORES[nome]);
    expect(marcado('Compacto')).toBe(true);
    expect(marcado('Rosa')).toBe(true);
    expect(marcado('Imagem da internet')).toBe(true);
    expect(screen.getByTestId('assinatura')).toBeInTheDocument();
    expect(screen.getByText('Sua assinatura está pronta')).toBeInTheDocument();
    expect(botao('Copiar assinatura')).toBeEnabled();
  });

  it('[C73] abre vazia quando o nome guardado é vazio, mesmo com outros campos', () => {
    guardar({ campos: { ...VALORES, nome: '' }, modelo: 'classico', cor: '#0a1c82', imagem: 'iniciais' });
    render(<AssinaturaView />);
    expect(campo('Cargo ou profissão (opcional)').value).toBe('Confeiteira');
    expect(screen.queryByTestId('assinatura')).toBeNull();
    expect(screen.getByText('Sua assinatura aparece aqui. Comece pelo seu nome.')).toBeInTheDocument();
    expect(botao('Copiar assinatura')).toBeDisabled();
  });

  const PADRAO = () => {
    expect(marcado('Clássico')).toBe(true);
    expect(marcado('Azul-marinho')).toBe(true);
    expect(marcado('Iniciais do nome')).toBe(true);
  };

  it('[C74] "{" abre a página vazia, sem erro, com o padrão', () => {
    guardar('{');
    render(<AssinaturaView />);
    for (const nome of NOMES_DOS_CAMPOS.filter((n) => n !== 'imagemUrl')) {
      if (nome === 'facebook' || nome === 'linkedin' || nome === 'tiktok' || nome === 'youtube') continue;
      expect(campo(ROTULOS[nome]).value).toBe('');
    }
    PADRAO();
    expect(screen.queryByTestId('assinatura')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('[C74] modelo fora da lista volta a "Clássico" e mantém o resto', () => {
    guardar({ campos: VALORES, modelo: 'gigante', cor: '#a3195b', imagem: 'internet' });
    render(<AssinaturaView />);
    expect(marcado('Clássico')).toBe(true);
    expect(marcado('Rosa')).toBe(true);
    expect(marcado('Imagem da internet')).toBe(true);
    expect(campo('Nome').value).toBe('Ana Souza');
  });

  it('[C74] cor fora da lista ("#ff0000") volta a Azul-marinho e mantém os campos', () => {
    guardar({ campos: VALORES, modelo: 'empilhado', cor: '#ff0000', imagem: 'nenhuma' });
    render(<AssinaturaView />);
    expect(marcado('Azul-marinho')).toBe(true);
    expect(marcado('Empilhado')).toBe(true);
    expect(marcado('Sem imagem')).toBe(true);
    expect(campo('Nome').value).toBe('Ana Souza');
    expect(campo('E-mail (opcional)').value).toBe('contato@docesdaana.com.br');
    expect(screen.getByTestId('assinatura')).toBeInTheDocument();
  });

  it('[C74] imagem fora da lista volta a "Iniciais do nome" e mantém o resto', () => {
    guardar({ campos: VALORES, modelo: 'compacto', cor: '#a3195b', imagem: 'foto' });
    render(<AssinaturaView />);
    expect(marcado('Iniciais do nome')).toBe(true);
    expect(marcado('Compacto')).toBe(true);
    expect(marcado('Rosa')).toBe(true);
  });

  it('[C74] modelo, cor e imagem errados juntos voltam ao padrão', () => {
    guardar({ campos: { nome: 'Ana' }, modelo: 1, cor: null, imagem: [] });
    render(<AssinaturaView />);
    PADRAO();
    expect(campo('Nome').value).toBe('Ana');
  });

  it('[C75] "campos" que não é objeto abre a página sem erro e com os campos vazios', () => {
    guardar('{"campos": 5}');
    render(<AssinaturaView />);
    expect(campo('Nome').value).toBe('');
    expect(screen.queryByTestId('assinatura')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('[C75] um campo que não é texto abre vazio e os outros ficam', () => {
    guardar('{"campos":{"nome":42,"cargo":"Confeiteira"}}');
    render(<AssinaturaView />);
    expect(campo('Nome').value).toBe('');
    expect(campo('Cargo ou profissão (opcional)').value).toBe('Confeiteira');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('O armazenamento não funciona (S3 AC 4)', () => {
  const quebrado = (erro: () => Error, quais: ('getItem' | 'setItem')[]) => {
    for (const metodo of quais) {
      vi.spyOn(Storage.prototype, metodo).mockImplementation(() => {
        throw erro();
      });
    }
  };

  const usar = async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    try {
      render(<AssinaturaView />);
      digitar('Nome', 'Ana Souza');
      escolher('Compacto');
      expect(screen.getByTestId('assinatura')).toBeInTheDocument();
      await fireEvent.click(botao('Copiar código HTML'));
      await screen.findByText('Código HTML copiado.');
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText(/erro|não conseguimos|armazen/i)).toBeNull();
    } finally {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  };

  it('[C76] bloqueado (getItem e setItem lançam): abre, aceita digitação e cópia, sem mensagem de erro', async () => {
    quebrado(() => new DOMException('negado', 'SecurityError'), ['getItem', 'setItem']);
    await usar();
  });

  it('[C76] cheio (setItem lança QuotaExceededError): abre, aceita digitação e cópia, sem mensagem de erro', async () => {
    quebrado(() => new DOMException('cheio', 'QuotaExceededError'), ['setItem']);
    await usar();
  });
});

describe('Apagar o que eu digitei (S3 AC 5)', () => {
  const comAna = () => {
    guardar({ campos: VALORES, modelo: 'compacto', cor: '#a3195b', imagem: 'nenhuma' });
    render(<AssinaturaView />);
  };

  it('[C77] pergunta, e "Sim, apagar" remove a chave, esvazia os campos, volta ao padrão e avisa', () => {
    comAna();
    expect(guardado()).not.toBeNull();
    fireEvent.click(botao('Apagar o que eu digitei'));
    expect(screen.getByText('Apagar tudo o que você digitou neste aparelho?')).toBeInTheDocument();
    expect(botao('Sim, apagar')).toBeInTheDocument();
    expect(botao('Cancelar')).toBeInTheDocument();
    // Perguntar ainda não apaga.
    expect(guardado()).not.toBeNull();

    fireEvent.click(botao('Sim, apagar'));

    expect(window.localStorage.getItem(CHAVE)).toBeNull();
    fireEvent.click(screen.getByText('Outras redes'));
    for (const nome of NOMES_DOS_CAMPOS) {
      if (nome === 'imagemUrl') continue;
      expect(campo(ROTULOS[nome]).value).toBe('');
    }
    expect(marcado('Clássico')).toBe(true);
    expect(marcado('Azul-marinho')).toBe(true);
    expect(marcado('Iniciais do nome')).toBe(true);
    expect(screen.queryByTestId('assinatura')).toBeNull();
    expect(screen.queryByText('Apagar tudo o que você digitou neste aparelho?')).toBeNull();
    expect(screen.getByText('Pronto, apagamos tudo.')).toHaveAttribute('role', 'status');
    // A chave não volta sozinha.
    expect(window.localStorage.getItem(CHAVE)).toBeNull();
  });

  it('[C77] depois de apagar, digitar de novo grava de novo', () => {
    comAna();
    fireEvent.click(botao('Apagar o que eu digitei'));
    fireEvent.click(botao('Sim, apagar'));
    digitar('Nome', 'Bia');
    expect(guardado().campos.nome).toBe('Bia');
    expect(guardado().modelo).toBe('classico');
  });

  it('[C78] "Cancelar" fecha a pergunta sem apagar nada', () => {
    comAna();
    fireEvent.click(botao('Apagar o que eu digitei'));
    fireEvent.click(botao('Cancelar'));
    expect(screen.queryByText('Apagar tudo o que você digitou neste aparelho?')).toBeNull();
    expect(screen.queryByText('Pronto, apagamos tudo.')).toBeNull();
    expect(guardado().campos).toEqual(VALORES);
    expect(guardado().modelo).toBe('compacto');
    expect(campo('Nome').value).toBe('Ana Souza');
    expect(marcado('Compacto')).toBe(true);
    expect(marcado('Rosa')).toBe(true);
    expect(marcado('Sem imagem')).toBe(true);
    expect(botao('Apagar o que eu digitei')).toBeInTheDocument();
  });

  const outrasRedes = () => screen.getByText('Outras redes').closest('details') as HTMLDetailsElement;
  const apagarTudo = () => {
    fireEvent.click(botao('Apagar o que eu digitei'));
    fireEvent.click(botao('Sim, apagar'));
  };

  it.each(['pelo aparelho', 'pelo clique'])(
    '[C103] aberto %s, "Outras redes" fica fechado depois de "Sim, apagar", e aberto de novo não fecha enquanto a pessoa digita',
    (como) => {
      if (como === 'pelo aparelho') {
        comAna();
      } else {
        render(<AssinaturaView />);
        digitar('Nome', 'Ana Souza');
        fireEvent.click(screen.getByText('Outras redes'));
      }
      expect(outrasRedes().open).toBe(true);

      apagarTudo();
      expect(outrasRedes().open).toBe(false);

      fireEvent.click(screen.getByText('Outras redes'));
      expect(outrasRedes().open).toBe(true);
      for (const valor of ['f', 'fb', 'f', '']) {
        digitar('Facebook', valor);
        expect(outrasRedes().open).toBe(true);
      }
      campo('LinkedIn').focus();
      digitar('LinkedIn', 'l');
      expect(outrasRedes().open).toBe(true);
      expect(document.activeElement).toBe(campo('LinkedIn'));
    },
  );
});

describe('O que a pessoa digitou volta igual (S3, data lifecycle)', () => {
  const ESTRANHOS = {
    nome: '  Ana & "Cia" <b>  ',
    cargo: 'Doceira 🍰 ',
    empresa: ' Café São João ',
    frase: 'Tudo "fresquinho" & <rápido> 😀',
  };

  const digitarEstranhos = () => {
    digitar('Nome', ESTRANHOS.nome);
    digitar('Cargo ou profissão (opcional)', ESTRANHOS.cargo);
    digitar('Empresa ou negócio (opcional)', ESTRANHOS.empresa);
    digitar('Frase (opcional)', ESTRANHOS.frase);
  };
  const lerEstranhos = () => ({
    nome: campo('Nome').value,
    cargo: campo('Cargo ou profissão (opcional)').value,
    empresa: campo('Empresa ou negócio (opcional)').value,
    frase: campo('Frase (opcional)').value,
  });

  it('[C80] salvar, reabrir e salvar de novo devolve os mesmos textos, com espaços, acentos, &, <, " e emoji', () => {
    const primeira = render(<AssinaturaView />);
    digitarEstranhos();
    const aoSalvar = window.localStorage.getItem(CHAVE);
    primeira.unmount();

    const segunda = render(<AssinaturaView />);
    expect(lerEstranhos()).toEqual(ESTRANHOS);
    // Mexer só na aparência grava de novo, e os textos continuam os mesmos.
    escolher('Empilhado');
    expect(guardado().campos).toMatchObject(ESTRANHOS);
    expect(JSON.parse(aoSalvar as string).campos).toMatchObject(ESTRANHOS);
    segunda.unmount();

    render(<AssinaturaView />);
    expect(lerEstranhos()).toEqual(ESTRANHOS);
    expect(marcado('Empilhado')).toBe(true);
  });
});
