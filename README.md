# Animado Pets

Plataforma de assinaturas de pet shop focada em cães. Produtos selecionados, entregues todo mês com amor.

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Framework | Next.js 14 (App Router) |
| Linguagem | TypeScript (strict mode) |
| Estilo | Tailwind CSS + shadcn/ui |
| Estado global | Zustand |
| Validação de env | T3 Env + Zod |
| Linting | ESLint + Prettier |
| Fontes | Fredoka (headings) + Outfit (body) |

## Pré-requisitos

- Node.js >= 18.17 (recomendado: versão LTS atual)
- npm >= 9

## Setup inicial

```bash
# 1. Clone o repositório
git clone <url-do-repo>
cd animado-pets

# 2. Instale as dependências
npm install

# 3. Configure as variáveis de ambiente
cp .env.example .env.local
# Edite .env.local e preencha os valores obrigatórios

# 4. Rode o servidor de desenvolvimento
npm run dev
```

O app estará disponível em [http://localhost:3000](http://localhost:3000).

## Variáveis de ambiente obrigatórias

Veja o arquivo [.env.example](.env.example) para a lista completa com descrições.

As variáveis mínimas para rodar localmente são:

```bash
DATABASE_URL="postgresql://postgres:password@localhost:5432/animado_pets"
NEXTAUTH_SECRET="gere-com-openssl-rand-base64-32"
PAYMENT_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_PAYMENT_PUBLIC_KEY="pk_test_..."
```

## Scripts disponíveis

```bash
npm run dev          # Servidor de desenvolvimento (hot reload)
npm run build        # Build de produção
npm run start        # Serve o build de produção
npm run lint         # Verifica erros de lint
npm run lint:fix     # Corrige erros de lint automaticamente
npm run format       # Formata o código com Prettier
npm run format:check # Verifica formatação sem modificar arquivos
npm run type-check   # Verifica tipos sem emitir arquivos
```

## Estrutura de pastas

```
animado-pets/
├── app/
│   ├── (public)/          # Rotas públicas (landing, login, cadastro, assinar)
│   │   ├── login/
│   │   ├── cadastro/
│   │   ├── assinar/
│   │   └── layout.tsx     # Header + Footer
│   ├── (auth)/            # Rotas protegidas — assinantes autenticados
│   │   ├── dashboard/
│   │   └── layout.tsx     # Middleware de autenticação
│   ├── (admin)/           # Rotas protegidas — role "admin"
│   │   ├── painel/
│   │   └── layout.tsx     # Middleware de role admin
│   ├── globals.css        # CSS global + variáveis CSS do shadcn/ui
│   └── layout.tsx         # Root layout (fontes, metadata, viewport)
│
├── components/
│   ├── ui/                # Componentes shadcn/ui customizados
│   │   ├── button.tsx
│   │   ├── badge.tsx
│   │   ├── card.tsx
│   │   ├── input.tsx
│   │   └── label.tsx
│   ├── layout/            # Header, Footer, Sidebar
│   ├── sections/          # Seções da landing page
│   └── forms/             # Formulários reutilizáveis
│
├── hooks/                 # React hooks customizados
├── lib/
│   └── utils.ts           # cn(), formatCurrency(), getInitials()
├── types/
│   └── index.ts           # Tipos globais do domínio
├── utils/                 # Utilitários puros (sem hooks)
│
├── env.ts                 # Validação de variáveis com T3 Env
├── components.json        # Configuração do shadcn/ui CLI
├── tailwind.config.ts     # Design system Animado Pets
├── next.config.mjs        # Config Next.js + security headers
├── .eslintrc.json         # Regras ESLint estritas
├── .prettierrc            # Config Prettier + plugin Tailwind
└── .env.example           # Template de variáveis de ambiente
```

## Design System

### Cores

| Token | Hex | Uso |
|-------|-----|-----|
| `pink` | `#FF1D8E` | Primária, CTAs |
| `pink-dark` | `#D4167A` | Hover/active de pink |
| `pink-light` | `#FFD6EC` | Fundos suaves, muted |
| `yellow` | `#E5D84A` | Secundária, destaques |
| `dark` | `#2D1B2E` | Texto principal |
| `dark-mid` | `#6B4C6E` | Texto secundário |
| `cream` | `#FDF8FF` | Background |
| `green` | `#4CAF7D` | Sucesso, badges positivos |

### Fontes

- **Headings** → Fredoka (`font-heading`) — amigável, arredondado
- **Body** → Outfit (`font-body` / `font-sans`) — legível, moderno

### Componentes shadcn/ui

Para adicionar mais componentes via CLI:

```bash
npx shadcn-ui@latest add <component>
# Exemplos:
npx shadcn-ui@latest add dialog
npx shadcn-ui@latest add toast
npx shadcn-ui@latest add select
```

## Segurança

O `next.config.mjs` aplica os seguintes headers HTTP em todas as rotas:

- **Content-Security-Policy (CSP)** — restringe fontes de scripts, estilos e frames
- **Strict-Transport-Security (HSTS)** — força HTTPS por 2 anos
- **X-Frame-Options: DENY** — previne clickjacking
- **X-Content-Type-Options: nosniff** — previne MIME sniffing
- **Referrer-Policy** — limita informações no header Referer
- **Permissions-Policy** — desabilita acesso a câmera, microfone e geolocalização
- **Cross-Origin-Opener-Policy / Resource-Policy** — isolamento de origem cruzada

## Cron Jobs

| Rota | Schedule (UTC) | Descrição |
|------|---------------|-----------|
| `/api/cron/lista-ciclo` | `0 11 10 * *` | Dia 10 — gera relatório do ciclo |
| `/api/cron/atualiza-lista` | `0 11 11-19 * *` | Dias 11–19 — atualiza com novos mensalistas |
| `/api/cron/ciclo-dia-20` | `0 9 20 * *` | Dia 20 — cria pedidos no Bling |
| `/api/cron/aviso-renovacao` | `0 12 * * *` | Diário — aviso de renovação 30 dias antes |

Todos protegidos por `Authorization: Bearer {CRON_SECRET}`. A Vercel injeta o header automaticamente.

## Regra de corte — novos assinantes

- Assinou até dia 18 → entrega no dia 20 do **mês atual**
- Assinou a partir do dia 19 → entrega no dia 20 do **mês seguinte**

Implementada em `app/api/webhooks/mercadopago/route.ts` (função `proximoDia20`).

## Checklist Go-Live

- [ ] Variáveis de ambiente configuradas na Vercel
- [ ] DNS propagado (Hostinger → Vercel)
- [ ] Admin role configurado no Supabase
- [ ] Migration 007 executada
- [ ] Logo carregada no painel admin
- [ ] Planos com imagens e preços corretos
- [ ] Conteúdo inicial do site preenchido
- [ ] Frete configurado (tabela por estado)
- [ ] Bling conectado via OAuth2
- [ ] Produtos Box Animado e Box Aventura sincronizados no Bling
- [ ] Webhook Bling configurado com URL de produção
- [ ] Webhook MP configurado com URL de produção
- [ ] Configurações de integrações preenchidas no admin
- [ ] Testar pré-cadastro + fluxo de criação de senha
- [ ] Testar regra de corte: assinar dia 18 vs dia 19
- [ ] Testar simulador de frete RS vs outro estado
- [ ] Testar upgrade antes e depois do dia 18
- [ ] Testar cron ciclo-dia-20 com múltiplos pets
- [ ] Confirmar 1 pedido por pet no Bling
- [ ] Confirmar NF-e sendo emitida pelo Bling
- [ ] Confirmar rastreio voltando para o site
- [ ] Confirmar e-mail de rastreio chegando para o cliente
