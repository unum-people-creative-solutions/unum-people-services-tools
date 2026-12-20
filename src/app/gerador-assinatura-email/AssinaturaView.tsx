'use client';

import React from 'react';
import { Header } from '../../components/Header';
import { Footer } from '../../components/Footer';
import { Bloco } from '../../components/ui/Bloco';
import { CampoDaAssinatura } from '../../components/assinatura/CampoDaAssinatura';
import { Aparencia } from '../../components/assinatura/Aparencia';
import { PreviaDaAssinatura } from '../../components/assinatura/PreviaDaAssinatura';
import { useAssinatura } from '../../hooks/useAssinatura';
import { LIMITES, MENSAGENS, validarCampos, type NomeDoCampo } from '../../utils/assinatura/campos';
import { montarAssinatura, type Aparencia as Escolhas } from '../../utils/assinatura/html';

const OUTRAS_REDES = ['facebook', 'linkedin', 'tiktok', 'youtube'] as const;

interface DefinicaoDoCampo {
  campo: NomeDoCampo;
  rotulo: string;
  placeholder: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
}

const QUEM_E_VOCE: DefinicaoDoCampo[] = [
  { campo: 'nome', rotulo: 'Nome', placeholder: 'Ana Souza', autoComplete: 'name' },
  { campo: 'cargo', rotulo: 'Cargo ou profissão (opcional)', placeholder: 'Confeiteira', autoComplete: 'organization-title' },
  { campo: 'empresa', rotulo: 'Empresa ou negócio (opcional)', placeholder: 'Doces da Ana', autoComplete: 'organization' },
  { campo: 'frase', rotulo: 'Frase (opcional)', placeholder: 'Atendo de segunda a sábado, das 8h às 18h.' },
];

const COMO_FALAR: DefinicaoDoCampo[] = [
  { campo: 'whatsapp', rotulo: 'WhatsApp (opcional)', placeholder: '(11) 98765-4321', inputMode: 'tel', autoComplete: 'tel-national' },
  { campo: 'telefone', rotulo: 'Telefone fixo (opcional)', placeholder: '(11) 3456-7890', inputMode: 'tel' },
  { campo: 'email', rotulo: 'E-mail (opcional)', placeholder: 'contato@seunegocio.com.br', inputMode: 'email', autoComplete: 'email' },
  { campo: 'site', rotulo: 'Site ou página (opcional)', placeholder: 'seunegocio.com.br', inputMode: 'url', autoComplete: 'url' },
  { campo: 'endereco', rotulo: 'Endereço (opcional)', placeholder: 'Rua, número - bairro, cidade - UF', autoComplete: 'street-address' },
];

const INSTAGRAM: DefinicaoDoCampo = { campo: 'instagram', rotulo: 'Instagram', placeholder: '@seunegocio' };

const OUTRAS: DefinicaoDoCampo[] = [
  { campo: 'facebook', rotulo: 'Facebook', placeholder: 'facebook.com/seunegocio', inputMode: 'url' },
  { campo: 'linkedin', rotulo: 'LinkedIn', placeholder: 'linkedin.com/in/seunome', inputMode: 'url' },
  { campo: 'tiktok', rotulo: 'TikTok', placeholder: '@seunegocio' },
  { campo: 'youtube', rotulo: 'YouTube', placeholder: 'youtube.com/@seunegocio', inputMode: 'url' },
];

const IMAGEM_DA_INTERNET: DefinicaoDoCampo = {
  campo: 'imagemUrl',
  rotulo: 'Endereço da imagem',
  placeholder: 'https://seunegocio.com.br/logo.png',
  inputMode: 'url',
};

const AJUDA_DA_IMAGEM =
  'Cole o endereço de uma imagem que já está na internet, como o logo do seu site. Ele começa com https://.';

export default function AssinaturaView({ children }: { children?: React.ReactNode }) {
  const { campos, aparencia, guardado, mudarCampo, mudarAparencia } = useAssinatura();
  const { dados, erros } = React.useMemo(() => validarCampos(campos), [campos]);
  // O erro de um campo só aparece depois que a pessoa sai dele com o valor errado (S1 AC 8); a partir
  // daí acompanha a digitação.
  const [errosVisiveis, setErrosVisiveis] = React.useState<ReadonlySet<NomeDoCampo>>(() => new Set());
  // O endereço da imagem que não carregou na prévia: ele fica fora da assinatura (S1 AC 12).
  const [imagemQueFalhou, setImagemQueFalhou] = React.useState<string | null>(null);
  const [aviso, setAviso] = React.useState<string | null>(null);

  const imagemFalhou = dados.imagemUrl !== undefined && dados.imagemUrl === imagemQueFalhou;
  const html = React.useMemo(
    () => montarAssinatura(imagemFalhou ? { ...dados, imagemUrl: undefined } : dados, aparencia),
    [dados, aparencia, imagemFalhou],
  );

  // "Outras redes" abre sozinho quando o aparelho devolve uma delas preenchida (S1 AC 4).
  const outrasGuardadas = guardado !== null && OUTRAS_REDES.some((rede) => guardado.campos[rede].trim() !== '');

  const digitar = (campo: NomeDoCampo, valor: string) => {
    setAviso(null);
    mudarCampo(campo, valor);
  };
  const escolher = (parte: Partial<Escolhas>) => {
    setAviso(null);
    mudarAparencia(parte);
  };
  const sair = (campo: NomeDoCampo) => {
    if (erros[campo] && !errosVisiveis.has(campo)) setErrosVisiveis(new Set(errosVisiveis).add(campo));
  };

  const copiarHtml = async () => {
    try {
      await navigator.clipboard.writeText(html);
    } catch {
      return;
    }
    setAviso('Código HTML copiado.');
  };

  const erroDe = (campo: NomeDoCampo) => (errosVisiveis.has(campo) ? erros[campo] : undefined);

  const campo = ({ campo: nome, rotulo, placeholder, inputMode, autoComplete }: DefinicaoDoCampo, extra: { ajuda?: string; erro?: string } = {}) => (
    <CampoDaAssinatura
      key={nome}
      rotulo={rotulo}
      valor={campos[nome]}
      onChange={(valor) => digitar(nome, valor)}
      onBlur={() => sair(nome)}
      maxLength={LIMITES[nome]}
      placeholder={placeholder}
      inputMode={inputMode}
      autoComplete={autoComplete}
      ajuda={extra.ajuda}
      erro={'erro' in extra ? extra.erro : erroDe(nome)}
    />
  );

  return (
    <div className="flex min-h-screen flex-col bg-ui-surface text-ui-ink">
      <Header ferramenta larguraDaFerramenta="larga" />

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-5 px-5 pb-10 pt-2">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-ui-ink">
            Gerador de assinatura de e-mail
          </h1>
          <p className="m-0 text-base leading-normal text-ui-muted">
            Monte a sua, copie e cole no Gmail, no Outlook ou no Apple Mail. Grátis, sem cadastro e sem anúncio.
          </p>
        </div>

        {/* Uma coluna no celular, com a prévia depois do formulário; de `md` em diante, duas (S1 AC 16). */}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 md:items-start md:gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            <Bloco numero={1} titulo="Quem é você">
              {QUEM_E_VOCE.map((definicao) => campo(definicao))}
            </Bloco>

            <Bloco numero={2} titulo="Como falar com você">
              {COMO_FALAR.map((definicao) => campo(definicao))}
            </Bloco>

            <Bloco numero={3} titulo="Redes sociais (opcional)">
              {campo(INSTAGRAM)}
              {/* Com o marcador do <details>, como no protótipo: o `Recolhivel` não mostra o triângulo. */}
              <details open={outrasGuardadas} className="border-t border-ui-line pt-3">
                <summary className="cursor-pointer py-1 text-[15px] font-semibold text-ui-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand-blue">
                  Outras redes
                </summary>
                <div className="flex flex-col gap-[18px] pt-3">{OUTRAS.map((definicao) => campo(definicao))}</div>
              </details>
            </Bloco>

            <Bloco numero={4} titulo="Aparência">
              <Aparencia
                escolhas={aparencia}
                onMudar={escolher}
                campoDaImagem={campo(IMAGEM_DA_INTERNET, {
                  ajuda: AJUDA_DA_IMAGEM,
                  erro: erroDe('imagemUrl') ?? (imagemFalhou ? MENSAGENS.imagem : undefined),
                })}
              />
            </Bloco>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <PreviaDaAssinatura
              html={html}
              onCopiarAssinatura={() => undefined}
              onCopiarHtml={copiarHtml}
              aviso={aviso}
              onImagemFalhou={(endereco) => {
                // Só a imagem da pessoa conta: um ícone que não carregou não é o endereço dela.
                if (endereco === dados.imagemUrl) setImagemQueFalhou(endereco);
              }}
            />
          </div>
        </div>

        {children}
      </main>

      <Footer />
    </div>
  );
}
