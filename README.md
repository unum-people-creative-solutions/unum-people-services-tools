
## 📚 Documentação Oficial (Arquitetura e TDDs)

**Nota Importante:** A documentação técnica detalhada, as regras de IA (Harness), os Technical Design Documents (TDDs) e o log de estado contínuo deste projeto **não ficam armazenados neste repositório**. 

Para obter o contexto arquitetural completo e consultar o *Single Source of Truth* do ecossistema, acesse o repositório centralizado de documentação:
👉 **[unum-people-docs](https://github.com/unum-people-creative-solutions/unum-people-docs.git)**

# Unum People - Ferramentas de Inteligência Estratégica

O ecossistema de ferramentas da **Unum People** foi projetado para eliminar o "achismo" da gestão de serviços e marketing, fornecendo dados precisos sobre rentabilidade, precificação e viabilidade de campanhas.

## 🚀 Ferramentas Disponíveis

### 1. Mapeamento Estratégico (Portfólio)
- **O que faz:** Analisa seu portfólio de serviços sob a ótica de escalabilidade e lucratividade.
- **Destaque:** Matrizes de Operação e Decisão para identificar quais serviços priorizar ou otimizar.
- **Caminho:** `/portfolio-analises`

### 2. Simulador de Precificação
- **O que faz:** Calcula o preço ideal de venda baseado nos seus custos fixos reais, capacidade produtiva e impostos.
- **Destaque:** Identifica o "Piso Aceitável" (break-even) e a margem de lucro real de cada projeto.
- **Caminho:** `/simulador-precificacao`

### 3. Calculadora de Viabilidade de Campanhas
- **O que faz:** Projeta o ROI e o CAC de campanhas de anúncios antes de você investir.
- **Destaque:** Simula cenários baseados em orçamento disponível ou meta de clientes desejada.
- **Caminho:** `/calculadora-viabilidade`

### 4. Gerador de QR code
- **O que faz:** cria o QR code de 11 tipos: Pix (BR Code estático do Banco Central, com o copia e cola), WhatsApp, Instagram e outras redes, link, Wi-Fi, avaliação no Google, como chegar, contato (vCard), e-mail, ligação e texto.
- **Destaque:** o QR é estático e nunca expira. Pode levar cor, logo e frase, e tem uma plaquinha para imprimir (A6 ou A4, impressão ou PNG a 300 DPI). Tudo é gerado no navegador.
- **Guardar:** o último QR fica no `localStorage` (`tools-qr-code:v1`), sem o logo, e há um botão para apagar.
- **Código:** `src/utils/qr/` (lógica pura e testes que leem o QR de volta com `jsqr`), `src/components/qr/`, `src/app/gerador-qr-code/`.
- **Medição:** ferramenta `qr-code`, com o evento próprio `baixou`.
- **Caminho:** `/gerador-qr-code`

### 5. Gerador de link do WhatsApp
- **O que faz:** monta o link oficial `wa.me` com a mensagem já escrita. Confere o número com DDD e explica o erro em português. Oferece 5 mensagens prontas e mostra a prévia de como a mensagem chega.
- **Destaque:** o link é do próprio WhatsApp e não expira, porque não passa por nenhum serviço nosso. A tela tem copiar, compartilhar, testar e o QR code do link, com um atalho que abre o gerador de QR já preenchido.
- **Guardar:** o número e a mensagem ficam no `localStorage` (`tools-link-whatsapp:v1`), e há um botão para apagar.
- **Código:** `src/utils/whatsapp.ts` (comum com o QR), `src/utils/linkWhatsapp/`, `src/components/linkWhatsapp/`, `src/app/gerador-link-whatsapp/`.
- **Medição:** ferramenta `link-whatsapp`; `baixou` = copiou, compartilhou, testou ou baixou o QR.
- **Caminho:** `/gerador-link-whatsapp`

### 6. Gerador de orçamento
- **O que faz:** monta o orçamento com os dados do negócio (e o logo), o cliente, os itens, o desconto, o total, a validade, as formas e as condições de pagamento. Baixa em PDF, compartilha o PDF onde o navegador deixa e manda um resumo pelo WhatsApp.
- **Destaque:** a prévia tem o mesmo layout do PDF, que é desenhado no navegador com `pdf-lib`. Um atalho traz o serviço e o preço calculados no Simulador de Precificação (`pricing_data`, só lida).
- **Guardar:** o negócio fica em `tools-negocio:v1` (o mesmo do recibo) e o orçamento em `tools-orcamento:v1`, no `localStorage`, e há um botão para apagar tudo deste aparelho.
- **Código:** `src/utils/documentos/` e `src/components/documentos/` (comuns com o recibo), `src/utils/orcamento/`, `src/components/orcamento/`, `src/app/gerador-de-orcamento/`.
- **Medição:** ferramenta `orcamento`; `baixou` = compartilhou, baixou o PDF ou mandou o resumo.
- **Caminho:** `/gerador-de-orcamento`

### 7. Gerador de recibo
- **O que faz:** monta o recibo de pagamento com o valor por extenso automático, quem pagou (CPF ou CNPJ), o que foi pago, a forma de pagamento e a assinatura desenhada com o dedo. Baixa em PDF de uma página, compartilha o PDF onde o navegador deixa e manda um resumo pelo WhatsApp.
- **Destaque:** a prévia tem o mesmo layout do PDF. Um atalho traz o cliente, o total e os itens do último orçamento (`tools-orcamento:v1`, só lida).
- **Guardar:** o negócio fica em `tools-negocio:v1` (o mesmo do orçamento) e o recibo em `tools-recibo:v1`, no `localStorage`; a assinatura não é guardada. Há um botão para apagar tudo deste aparelho.
- **Código:** `src/utils/documentos/` e `src/components/documentos/` (comuns com o orçamento), `src/utils/recibo/`, `src/components/recibo/`, `src/app/gerador-de-recibo/`.
- **Medição:** ferramenta `recibo`; `baixou` = compartilhou, baixou o PDF ou mandou o resumo.
- **Caminho:** `/gerador-de-recibo`

## 🛠️ Stack Técnica

- **Framework:** [Next.js](https://nextjs.org) (App Router)
- **Linguagem:** TypeScript
- **Estilização:** Tailwind CSS
- **Ícones:** Lucide React
- **Gráficos:** Recharts
- **QR code:** `qrcode` (só a matriz; o desenho em SVG e canvas é nosso)
- **PDF do orçamento e do recibo:** `pdf-lib`
- **Testes:** Vitest + React Testing Library

## 📦 Desenvolvimento

### Instalação

```bash
npm install
```

### Servidor de Desenvolvimento

```bash
npm run dev
```

### Variáveis de ambiente

O cadastro e o login da Unum leem 4 variáveis públicas. Copie `.env.example` para `.env.local` e preencha:

- `NEXT_PUBLIC_API_URL`: endereço da API da Unum (cadastro, `GET /me/tenants` e o termo de uso).
- `NEXT_PUBLIC_COGNITO_HOSTED_UI_DOMAIN`: domínio do Hosted UI do Cognito (`auth.unumpeople.com.br`).
- `NEXT_PUBLIC_COGNITO_TOOLS_CLIENT_ID`: o client `tools` do user pool, usado no login com PKCE.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: chave pública do Turnstile, no formulário de cadastro.

### Build e Produção

```bash
npm run build
npm run start
```

### Qualidade e Testes

```bash
npm run lint    # Verificação de padrões e tipos
npm test        # Execução da suíte de testes unitários
```

## 📰 Conteúdo e anúncios

O site não tem anúncios desde 23/11/2026, por decisão do dono (o AdSense foi removido, junto com o aviso de cookies e o `ads.txt`). Cada ferramenta continua com um guia escrito em `src/components/guias/`, renderizado no servidor e passado à View como `children`, logo depois da ferramenta. O exemplo de cada guia vem de uma constante `EXEMPLO_*`, e o teste alimenta a ferramenta real com ela: se uma fórmula mudar, o teste do guia quebra até o texto ser atualizado.

## 🎨 Identidade Visual

O projeto utiliza a identidade visual da Unum People, baseada na fonte **Poppins** e uma paleta de cores estratégica:
- **Brand Blue:** `#030066` (Profissionalismo e Confiança)
- **Brand Orange:** `#FF4D00` (Ação e Energia)
- **Brand Grey:** `#4D4D4D` (Sóbrio e Elegante)

---
© 2026 Unum People Creative Solutions. Todos os direitos reservados.
