// Door 2: o HTML da assinatura, na forma literal de `montarAssinatura` do protótipo
// (`.specs/features/assinatura-de-email/referencia/prototipo.html`). Só tabelas, estilo em linha, Arial,
// sem <style>, sem classe, sem fonte externa e sem imagem embutida: é o que o Gmail, o Outlook e o
// Apple Mail montam igual. Todo texto digitado sai escapado.

import { validarCampos, type Campos, type Dados } from './campos';
import { iniciais } from './iniciais';

export type Modelo = 'classico' | 'empilhado' | 'compacto';
export type Imagem = 'iniciais' | 'internet' | 'nenhuma';

export interface Aparencia {
  modelo: Modelo;
  /** `#rrggbb`, uma das `CORES_DA_ASSINATURA`. */
  cor: string;
  imagem: Imagem;
}

export const REDES = [
  { rede: 'whatsapp', nome: 'WhatsApp' },
  { rede: 'instagram', nome: 'Instagram' },
  { rede: 'facebook', nome: 'Facebook' },
  { rede: 'linkedin', nome: 'LinkedIn' },
  { rede: 'tiktok', nome: 'TikTok' },
  { rede: 'youtube', nome: 'YouTube' },
] as const;

export type Rede = (typeof REDES)[number]['rede'];

const TEXTO = '#3c4250';
const SUAVE = '#6b7080';

export function escaparHtml(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Door 3: o ícone da rede na cor, hospedado no Tools. O endereço nunca muda. */
export function urlDoIcone(rede: Rede, cor: string): string {
  return `https://tools.unumpeople.com.br/assinatura/v1/${rede}-${cor.slice(1).toLowerCase()}.png`;
}

function linkDaRede(rede: Rede, dados: Dados): string | undefined {
  return rede === 'whatsapp' ? dados.whatsapp?.link : dados[rede];
}

/** O HTML da assinatura a partir dos dados já validados; sem nome, o texto vazio. */
export function montarAssinatura(dados: Dados, { modelo, cor, imagem: escolha }: Aparencia): string {
  const nome = dados.nome.trim();
  if (!nome) return '';
  const esc = escaparHtml;

  const cargoEmpresa = [dados.cargo.trim(), dados.empresa.trim()].filter(Boolean).map(esc).join(' · ');
  const contatos: [string, string, string][] = [];
  if (dados.whatsapp) contatos.push(['WhatsApp', dados.whatsapp.link, dados.whatsapp.texto]);
  if (dados.telefone) contatos.push(['Telefone', dados.telefone.link, dados.telefone.texto]);
  if (dados.email) contatos.push(['E-mail', `mailto:${dados.email}`, dados.email]);
  if (dados.site) contatos.push(['Site', dados.site.link, dados.site.texto]);

  const a = (href: string, texto: string) =>
    `<a href="${esc(href)}" style="color:${TEXTO};text-decoration:none">${esc(texto)}</a>`;
  const rotulo = (r: string) => `<span style="color:${cor};font-weight:bold">${r}</span>`;
  const redes = REDES.flatMap(({ rede, nome: nomeDaRede }) => {
    const link = linkDaRede(rede, dados);
    if (!link) return [];
    return [
      `<a href="${esc(link)}" style="text-decoration:none"><img src="${urlDoIcone(rede, cor)}" width="20" height="20" alt="${nomeDaRede}" style="display:inline-block;width:20px;height:20px;border:0;margin:0 6px 0 0"></a>`,
    ];
  }).join('');
  const nomeH = `<span style="font-size:16px;font-weight:bold;color:${cor}">${esc(nome)}</span>`;
  const frase = dados.frase.trim()
    ? `<span style="font-size:12px;font-style:italic;color:${SUAVE}">${esc(dados.frase.trim())}</span>`
    : '';
  const endereco = dados.endereco.trim() ? `<span style="color:${SUAVE}">${esc(dados.endereco.trim())}</span>` : '';
  const tabela = (miolo: string) =>
    `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:${TEXTO}">${miolo}</table>`;

  if (modelo === 'compacto') {
    const linha1 = nomeH + (cargoEmpresa ? `<span style="color:${SUAVE}"> | ${cargoEmpresa}</span>` : '');
    const linha2 = contatos.map(([r, h, t]) => `${rotulo(r)} ${a(h, t)}`).join(`<span style="color:${SUAVE}"> | </span>`);
    const linhas = [linha1, linha2, endereco, redes ? `<span style="display:inline-block;padding-top:4px">${redes}</span>` : '', frase]
      .filter(Boolean)
      .join('<br>');
    return tabela(`<tr><td style="padding:0;vertical-align:top">${linhas}</td></tr>`);
  }

  let imagem = '';
  if (escolha === 'iniciais') {
    imagem = `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr><td width="64" height="64" align="center" valign="middle" bgcolor="${cor}" style="width:64px;height:64px;border-radius:32px;background-color:${cor};color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:24px;font-weight:bold;text-align:center">${esc(iniciais(nome))}</td></tr></table>`;
  } else if (escolha === 'internet' && dados.imagemUrl) {
    imagem = `<img src="${esc(dados.imagemUrl)}" width="80" alt="${esc(nome)}" style="display:block;width:80px;max-width:80px;height:auto;border:0;border-radius:8px">`;
  }

  const texto = [
    nomeH,
    cargoEmpresa ? `<span style="color:${SUAVE}">${cargoEmpresa}</span>` : '',
    ...contatos.map(([r, h, t]) => `${rotulo(r)} ${a(h, t)}`),
    endereco,
    redes ? `<span style="display:inline-block;padding-top:6px">${redes}</span>` : '',
    frase,
  ]
    .filter(Boolean)
    .join('<br>');

  if (modelo === 'empilhado') {
    return tabela(
      (imagem ? `<tr><td style="padding:0 0 10px 0">${imagem}</td></tr>` : '') +
        `<tr><td style="border-top:2px solid ${cor};padding:10px 0 0 0;vertical-align:top">${texto}</td></tr>`,
    );
  }
  return tabela(
    `<tr>${imagem ? `<td style="padding:0 14px 0 0;vertical-align:top">${imagem}</td>` : ''}<td style="border-left:2px solid ${cor};padding:0 0 0 14px;vertical-align:top">${texto}</td></tr>`,
  );
}

/**
 * Valida os campos e monta o HTML. `imagemFalhou`: a imagem da internet não carregou na prévia e
 * fica fora (S1 AC 12).
 */
export function assinaturaDosCampos(campos: Campos, aparencia: Aparencia, opcoes: { imagemFalhou?: boolean } = {}): string {
  const { dados } = validarCampos(campos);
  if (opcoes.imagemFalhou) delete dados.imagemUrl;
  return montarAssinatura(dados, aparencia);
}
