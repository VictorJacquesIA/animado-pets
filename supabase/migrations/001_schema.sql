-- =============================================================================
-- ANIMADO PETS — Migration 001: Schema completo
-- Executar no SQL Editor do Supabase ou via CLI: supabase db push
-- =============================================================================

-- ---------------------------------------------------------------------------
-- EXTENSÕES
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- gen_random_uuid() (Postgres < 13)
CREATE EXTENSION IF NOT EXISTS "pg_trgm";   -- índices de busca por similaridade

-- ---------------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------------

CREATE TYPE public.porte_enum AS ENUM ('micro', 'pequeno', 'medio', 'grande');
CREATE TYPE public.genero_enum AS ENUM ('macho', 'femea');
CREATE TYPE public.tipo_plano_enum AS ENUM ('box', 'tapete');
CREATE TYPE public.status_assinatura_enum AS ENUM ('ativo', 'cancelado', 'inadimplente', 'pausado', 'trial');
CREATE TYPE public.periodicidade_enum AS ENUM ('mensal', 'semestral', 'anual');
CREATE TYPE public.status_pagamento_enum AS ENUM ('pendente', 'aprovado', 'recusado', 'reembolsado', 'cancelado');
CREATE TYPE public.metodo_pagamento_enum AS ENUM ('cartao_credito', 'pix', 'boleto');

-- ---------------------------------------------------------------------------
-- TABELA: profiles
-- Dados pessoais do usuário (1-para-1 com auth.users)
-- ---------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  nome          TEXT NOT NULL,
  cpf           TEXT UNIQUE,
  telefone      TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.profiles IS 'Dados pessoais dos usuários — extensão de auth.users';
COMMENT ON COLUMN public.profiles.cpf IS 'CPF formatado como 000.000.000-00';

-- ---------------------------------------------------------------------------
-- TABELA: pets
-- Cães cadastrados pelo usuário
-- ---------------------------------------------------------------------------
CREATE TABLE public.pets (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome             TEXT NOT NULL,
  raca             TEXT,
  porte            public.porte_enum NOT NULL,
  peso             NUMERIC(5, 2),              -- kg com 2 casas decimais
  data_nascimento  DATE,
  genero           public.genero_enum NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.pets IS 'Cães cadastrados pelos assinantes';
COMMENT ON COLUMN public.pets.peso IS 'Peso do animal em quilogramas';

-- ---------------------------------------------------------------------------
-- TABELA: planos
-- Catálogo de planos de assinatura
-- ---------------------------------------------------------------------------
CREATE TABLE public.planos (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug              TEXT NOT NULL UNIQUE,
  nome              TEXT NOT NULL,
  descricao         TEXT,
  tipo              public.tipo_plano_enum NOT NULL,
  preco_mensal      NUMERIC(10, 2),            -- NULL quando não disponível
  preco_semestral   NUMERIC(10, 2),
  preco_anual       NUMERIC(10, 2),
  features          JSONB NOT NULL DEFAULT '[]'::jsonb,  -- array de strings
  imagem_url        TEXT,
  ativo             BOOLEAN NOT NULL DEFAULT true,
  ordem             INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.planos IS 'Catálogo de planos de assinatura disponíveis';
COMMENT ON COLUMN public.planos.features IS 'Array JSON de strings descrevendo o que está incluso no plano';
COMMENT ON COLUMN public.planos.ordem IS 'Ordem de exibição na listagem de planos (menor primeiro)';

-- ---------------------------------------------------------------------------
-- TABELA: assinaturas
-- Vínculos entre usuário e plano
-- ---------------------------------------------------------------------------
CREATE TABLE public.assinaturas (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plano_id          UUID NOT NULL REFERENCES public.planos(id),
  status            public.status_assinatura_enum NOT NULL DEFAULT 'trial',
  data_inicio       TIMESTAMPTZ NOT NULL DEFAULT now(),
  data_renovacao    TIMESTAMPTZ,
  periodicidade     public.periodicidade_enum NOT NULL DEFAULT 'mensal',
  payment_id        TEXT,                      -- ID externo no gateway (MP, Stripe…)
  upsell_tapete     BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.assinaturas IS 'Assinaturas ativas e históricas dos usuários';
COMMENT ON COLUMN public.assinaturas.payment_id IS 'ID do plano/assinatura no gateway de pagamento externo';
COMMENT ON COLUMN public.assinaturas.upsell_tapete IS 'Indica se o assinante adicionou tapetes higiênicos como upsell';

-- ---------------------------------------------------------------------------
-- TABELA: pagamentos
-- Registro de cada cobrança realizada
-- ---------------------------------------------------------------------------
CREATE TABLE public.pagamentos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assinatura_id   UUID NOT NULL REFERENCES public.assinaturas(id) ON DELETE CASCADE,
  valor           NUMERIC(10, 2) NOT NULL,
  status          public.status_pagamento_enum NOT NULL DEFAULT 'pendente',
  metodo          public.metodo_pagamento_enum,
  payload_mp      JSONB,                       -- payload completo do webhook (Mercado Pago)
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.pagamentos IS 'Histórico de cobranças por assinatura';
COMMENT ON COLUMN public.pagamentos.payload_mp IS 'Payload bruto do webhook Mercado Pago para auditoria';

-- ---------------------------------------------------------------------------
-- TABELA: enderecos
-- Endereços de entrega dos usuários
-- ---------------------------------------------------------------------------
CREATE TABLE public.enderecos (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cep          TEXT NOT NULL,
  rua          TEXT NOT NULL,
  numero       TEXT NOT NULL,
  complemento  TEXT,
  bairro       TEXT NOT NULL,
  cidade       TEXT NOT NULL,
  estado       CHAR(2) NOT NULL,              -- sigla UF, ex: SP
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.enderecos IS 'Endereços de entrega cadastrados pelos usuários';

-- ---------------------------------------------------------------------------
-- TABELA: conteudo_site
-- CMS simples de chave-valor para edição via painel admin
-- ---------------------------------------------------------------------------
CREATE TABLE public.conteudo_site (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chave             TEXT NOT NULL UNIQUE,      -- ex: 'hero_titulo', 'hero_subtitulo'
  valor_texto       TEXT,
  valor_imagem_url  TEXT,
  secao             TEXT NOT NULL,             -- ex: 'hero', 'faq', 'sobre'
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by        UUID REFERENCES auth.users(id)
);

COMMENT ON TABLE public.conteudo_site IS 'CMS de chave-valor para conteúdo editável do site';
COMMENT ON COLUMN public.conteudo_site.chave IS 'Identificador único do conteúdo, usado no código front-end';

-- ---------------------------------------------------------------------------
-- TABELA: audit_logs
-- Rastreabilidade de ações sensíveis
-- ---------------------------------------------------------------------------
CREATE TABLE public.audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  acao        TEXT NOT NULL,                   -- ex: 'cancelar_assinatura', 'atualizar_plano'
  tabela      TEXT NOT NULL,                   -- tabela afetada
  ip          INET,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.audit_logs IS 'Log de auditoria de ações sensíveis no sistema';
COMMENT ON COLUMN public.audit_logs.ip IS 'IP do cliente que realizou a ação';

-- ---------------------------------------------------------------------------
-- ÍNDICES
-- ---------------------------------------------------------------------------

-- profiles
CREATE INDEX idx_profiles_user_id ON public.profiles(user_id);

-- pets
CREATE INDEX idx_pets_owner_id     ON public.pets(owner_id);
CREATE INDEX idx_pets_porte        ON public.pets(porte);

-- planos
CREATE INDEX idx_planos_tipo       ON public.planos(tipo);
CREATE INDEX idx_planos_ativo      ON public.planos(ativo);
CREATE INDEX idx_planos_ordem      ON public.planos(ordem);

-- assinaturas
CREATE INDEX idx_assinaturas_user_id        ON public.assinaturas(user_id);
CREATE INDEX idx_assinaturas_plano_id       ON public.assinaturas(plano_id);
CREATE INDEX idx_assinaturas_status         ON public.assinaturas(status);
CREATE INDEX idx_assinaturas_data_renovacao ON public.assinaturas(data_renovacao)
  WHERE status = 'ativo';                      -- índice parcial — só registros ativos

-- pagamentos
CREATE INDEX idx_pagamentos_assinatura_id ON public.pagamentos(assinatura_id);
CREATE INDEX idx_pagamentos_status        ON public.pagamentos(status);
CREATE INDEX idx_pagamentos_created_at    ON public.pagamentos(created_at DESC);

-- enderecos
CREATE INDEX idx_enderecos_user_id ON public.enderecos(user_id);

-- conteudo_site
CREATE INDEX idx_conteudo_site_secao ON public.conteudo_site(secao);

-- audit_logs
CREATE INDEX idx_audit_logs_user_id    ON public.audit_logs(user_id);
CREATE INDEX idx_audit_logs_tabela     ON public.audit_logs(tabela);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- ---------------------------------------------------------------------------
-- FUNÇÃO HELPER: is_admin()
-- Verifica se o usuário autenticado tem role 'admin' no JWT (app_metadata)
--
-- Para promover um usuário a admin via SQL (requer service role):
--   UPDATE auth.users
--   SET raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'::jsonb
--   WHERE email = 'admin@animadopets.com.br';
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin',
    false
  );
$$;

COMMENT ON FUNCTION public.is_admin() IS
  'Retorna true se o JWT do usuário autenticado contém app_metadata.role = "admin"';

-- ---------------------------------------------------------------------------
-- TRIGGER: cria profile automaticamente ao registrar novo usuário
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, nome)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data ->> 'name',
      split_part(NEW.email, '@', 1)
    )
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

COMMENT ON FUNCTION public.handle_new_user() IS
  'Cria automaticamente um registro em profiles quando um novo usuário se registra';

-- ---------------------------------------------------------------------------
-- TRIGGER: atualiza updated_at em conteudo_site
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_conteudo_site_updated_at
  BEFORE UPDATE ON public.conteudo_site
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
