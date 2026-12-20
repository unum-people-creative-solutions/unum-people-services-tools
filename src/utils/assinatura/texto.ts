// O texto puro da assinatura (S2 AC 1): o `text/plain` que vai junto do HTML na área de transferência,
// uma linha por dado. Não é HTML: nada é escapado.

import type { Dados } from './campos';
import { REDES } from './html';

/** O texto puro a partir dos dados já validados; sem nome, o texto vazio. */
export function textoDaAssinatura(dados: Dados): string {
  const nome = dados.nome.trim();
  if (!nome) return '';

  const cargoEmpresa = [dados.cargo.trim(), dados.empresa.trim()].filter(Boolean).join(' · ');
  const perfis = REDES.filter(({ rede }) => rede !== 'whatsapp').flatMap(({ rede, nome: nomeDaRede }) => {
    const link = dados[rede];
    return link ? [`${nomeDaRede} ${link}`] : [];
  });

  return [
    nome,
    cargoEmpresa,
    dados.whatsapp && `WhatsApp ${dados.whatsapp.texto}`,
    dados.telefone && `Telefone ${dados.telefone.texto}`,
    dados.email && `E-mail ${dados.email}`,
    dados.site && `Site ${dados.site.texto}`,
    dados.endereco.trim(),
    ...perfis,
    dados.frase.trim(),
  ]
    .filter(Boolean)
    .join('\n');
}
