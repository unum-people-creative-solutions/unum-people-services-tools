import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AssinaturaView from '../AssinaturaView';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const ABAS = ['Gmail', 'Outlook', 'Apple Mail', 'Celular'] as const;

const PASSOS: Record<(typeof ABAS)[number], string[]> = {
  Gmail: [
    'No computador, abra o Gmail, clique na engrenagem e em "Ver todas as configurações".',
    'Na aba "Geral", desça até "Assinatura" e clique em "Criar nova". Dê um nome, como "Trabalho".',
    'Clique na caixa ao lado e cole a assinatura (Ctrl+V).',
    'Em "Padrões de assinatura", escolha a assinatura nova para "Novos e-mails" e "Respostas/encaminhamentos".',
    'Clique em "Salvar alterações", no fim da página.',
  ],
  Outlook: [
    'No Outlook na web ou no novo Outlook, abra Configurações e depois Contas e Assinaturas.',
    'Clique em Nova assinatura, dê um nome e cole a assinatura (Ctrl+V).',
    'Escolha a assinatura para novas mensagens e para respostas e clique em Salvar.',
    'No Outlook clássico do Windows, o caminho é Arquivo, Opções, Email, Assinaturas.',
  ],
  'Apple Mail': [
    'No Mac, abra o Mail e vá em Mail, Ajustes, Assinaturas.',
    'Escolha a conta, clique em + e dê um nome.',
    'Desmarque a opção de usar sempre a fonte padrão das mensagens.',
    'Cole a assinatura (Cmd+V) e feche a janela.',
  ],
  Celular: [
    'iPhone e iPad: copie a assinatura nesta página pelo próprio aparelho. Abra Ajustes, Apps, Mail, Assinatura e cole.',
    'Se a formatação sumir no iPhone, agite o aparelho e toque em Desfazer.',
    'Android: o app do Gmail aceita só texto na assinatura do celular. Configure a assinatura no Gmail do computador: ela vale para os e-mails que você manda pelo computador.',
  ],
};

const digitar = (rotulo: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const aba = (nome: string) => screen.getByRole('tab', { name: nome });
const passosVisiveis = () =>
  within(screen.getByRole('tabpanel')).getAllByRole('listitem').map((item) => item.textContent);

beforeEach(() => {
  window.localStorage.clear();
});

describe('"Onde colar" (S2 AC 5)', () => {
  it('[C67] não existe sem assinatura, aparece com o nome e some quando o nome é apagado', () => {
    render(<AssinaturaView />);
    expect(screen.queryByRole('heading', { name: 'Onde colar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();

    digitar('Nome', 'Ana Souza');
    expect(screen.getByRole('heading', { level: 2, name: 'Onde colar' })).toBeInTheDocument();
    expect(screen.getByRole('tablist')).toBeInTheDocument();

    digitar('Nome', '');
    expect(screen.queryByRole('heading', { name: 'Onde colar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('[C67] vem com as abas Gmail, Outlook, Apple Mail e Celular, e o Gmail aberto', () => {
    render(<AssinaturaView />);
    digitar('Nome', 'Ana Souza');
    expect(screen.getAllByRole('tab').map((a) => a.textContent)).toEqual([...ABAS]);
    expect(aba('Gmail')).toHaveAttribute('aria-selected', 'true');
    for (const outra of ['Outlook', 'Apple Mail', 'Celular']) expect(aba(outra)).toHaveAttribute('aria-selected', 'false');
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
  });

  it('[C67] abre pronta, com o bloco, quando o nome guardado é válido', () => {
    window.localStorage.setItem(
      'tools-assinatura-email:v1',
      JSON.stringify({ campos: { nome: 'Ana Souza' }, modelo: 'classico', cor: '#0a1c82', imagem: 'iniciais' }),
    );
    render(<AssinaturaView />);
    expect(screen.getByRole('heading', { name: 'Onde colar' })).toBeInTheDocument();
    expect(aba('Gmail')).toHaveAttribute('aria-selected', 'true');
  });

  it.each(ABAS)('[C68] a aba %s mostra os passos do plano, na ordem e com o texto exato', (nome) => {
    render(<AssinaturaView />);
    digitar('Nome', 'Ana Souza');
    fireEvent.click(aba(nome));
    expect(aba(nome)).toHaveAttribute('aria-selected', 'true');
    expect(passosVisiveis()).toEqual(PASSOS[nome]);
    expect(PASSOS[nome]).toHaveLength({ Gmail: 5, Outlook: 4, 'Apple Mail': 4, Celular: 3 }[nome]);
  });

  it('[C68] os passos são uma lista numerada, e o painel é nomeado pela aba', () => {
    render(<AssinaturaView />);
    digitar('Nome', 'Ana Souza');
    fireEvent.click(aba('Outlook'));
    expect(within(screen.getByRole('tabpanel')).getByRole('list').tagName).toBe('OL');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Outlook');
    expect(aba('Outlook')).toHaveAttribute('aria-controls', screen.getByRole('tabpanel').id);
  });
});

describe('As abas com o teclado (S2 AC 6)', () => {
  const abrir = () => {
    render(<AssinaturaView />);
    digitar('Nome', 'Ana Souza');
  };

  it('[C69] a lista de abas é um tablist com nome', () => {
    abrir();
    expect(screen.getByRole('tablist')).toHaveAttribute('role', 'tablist');
    expect(screen.getByRole('tablist')).toHaveAccessibleName('Onde colar a assinatura');
  });

  it('[C69] a seta para a direita vai à aba seguinte, e o foco vai junto', () => {
    abrir();
    aba('Gmail').focus();
    fireEvent.keyDown(aba('Gmail'), { key: 'ArrowRight' });
    expect(aba('Outlook')).toHaveAttribute('aria-selected', 'true');
    expect(aba('Outlook')).toHaveFocus();
    expect(passosVisiveis()).toEqual(PASSOS.Outlook);
    fireEvent.keyDown(aba('Outlook'), { key: 'ArrowRight' });
    expect(aba('Apple Mail')).toHaveAttribute('aria-selected', 'true');
  });

  it('[C69] a seta para a esquerda vai à aba anterior', () => {
    abrir();
    fireEvent.click(aba('Apple Mail'));
    aba('Apple Mail').focus();
    fireEvent.keyDown(aba('Apple Mail'), { key: 'ArrowLeft' });
    expect(aba('Outlook')).toHaveAttribute('aria-selected', 'true');
    expect(aba('Outlook')).toHaveFocus();
  });

  it('[C69] a seta para a direita na última aba volta à primeira, e a esquerda na primeira vai à última', () => {
    abrir();
    fireEvent.click(aba('Celular'));
    aba('Celular').focus();
    fireEvent.keyDown(aba('Celular'), { key: 'ArrowRight' });
    expect(aba('Gmail')).toHaveAttribute('aria-selected', 'true');
    expect(aba('Gmail')).toHaveFocus();
    expect(passosVisiveis()).toEqual(PASSOS.Gmail);

    fireEvent.keyDown(aba('Gmail'), { key: 'ArrowLeft' });
    expect(aba('Celular')).toHaveAttribute('aria-selected', 'true');
    expect(aba('Celular')).toHaveFocus();
  });

  it('[C69] só a aba aberta entra na ordem do Tab (as outras têm tabindex -1)', () => {
    abrir();
    fireEvent.click(aba('Outlook'));
    expect(aba('Outlook')).toHaveAttribute('tabindex', '0');
    for (const outra of ['Gmail', 'Apple Mail', 'Celular']) expect(aba(outra)).toHaveAttribute('tabindex', '-1');
  });
});
