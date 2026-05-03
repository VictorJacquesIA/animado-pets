-- =============================================================================
-- ANIMADO PETS — Migration 007
-- 1. Remove 'micro' do enum porte_enum
-- 2. Nova tabela config_integracoes
-- 3. Novas colunas em profiles (conta_status, senha_criada_em)
-- 4. Nova coluna em planos (whatsapp_msg_upgrade)
-- 5. Índices auxiliares
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. REMOVER 'micro' do enum porte_enum
--
-- PostgreSQL não permite DROP VALUE em enum diretamente.
-- Estratégia: migrar dados → criar novo enum → alterar coluna → drop old → rename.
-- ---------------------------------------------------------------------------

-- 1a. Normalizar registros existentes com porte='micro' → 'pequeno'
UPDATE public.pets
  SET porte = 'pequeno'
  WHERE porte = 'micro';

-- 1b. Criar novo enum sem 'micro'
CREATE TYPE public.porte_enum_v2 AS ENUM ('pequeno', 'medio', 'grande');

-- 1c. Alterar a coluna da tabela pets para usar o novo enum
ALTER TABLE public.pets
  ALTER COLUMN porte TYPE public.porte_enum_v2
  USING porte::text::public.porte_enum_v2;

-- 1d. Remover o enum antigo
DROP TYPE public.porte_enum;

-- 1e. Renomear o novo enum para manter o nome canônico
ALTER TYPE public.porte_enum_v2 RENAME TO porte_enum;

-- ---------------------------------------------------------------------------
-- 2. NOVA TABELA: config_integracoes
-- ---------------------------------------------------------------------------

CREATE TABLE public.config_integracoes (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  chave       TEXT         NOT NULL UNIQUE,
  valor       TEXT,
  descricao   TEXT,
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by  UUID         REFERENCES auth.users(id)
);

COMMENT ON TABLE public.config_integracoes IS
  'Configurações e credenciais de integrações externas — editáveis pelo admin';

-- RLS
ALTER TABLE public.config_integracoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access on config_integracoes"
  ON public.config_integracoes
  FOR ALL
  USING  (public.is_admin())
  WITH CHECK (public.is_admin());

-- Trigger updated_at (reutiliza a função set_updated_at da migration 001)
CREATE TRIGGER trg_config_integracoes_updated_at
  BEFORE UPDATE ON public.config_integracoes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Dados iniciais
INSERT INTO public.config_integracoes (chave, valor, descricao) VALUES
  ('mp_access_token',              NULL, 'Mercado Pago — Access Token de produção'),
  ('mp_public_key',                NULL, 'Mercado Pago — Public Key'),
  ('mp_webhook_secret',            NULL, 'Mercado Pago — Webhook Secret'),
  ('bling_client_id',              NULL, 'Bling — Client ID'),
  ('bling_client_secret',          NULL, 'Bling — Client Secret'),
  ('bling_webhook_secret',         NULL, 'Bling — Webhook Secret'),
  ('resend_api_key',               NULL, 'Resend — API Key'),
  ('upstash_url',                  NULL, 'Upstash Redis — REST URL'),
  ('upstash_token',                NULL, 'Upstash Redis — REST Token'),
  ('whatsapp_numero',              NULL, 'WhatsApp para downgrade (ex: 5548999999999)'),
  ('whatsapp_mensagem_downgrade',  NULL, 'Mensagem pré-definida para downgrade via WhatsApp');

-- ---------------------------------------------------------------------------
-- 3. NOVAS COLUNAS em profiles
-- ---------------------------------------------------------------------------

ALTER TABLE public.profiles
  ADD COLUMN conta_status    TEXT         NOT NULL DEFAULT 'pendente'
    CHECK (conta_status IN ('pendente', 'ativa')),
  ADD COLUMN senha_criada_em TIMESTAMPTZ;

COMMENT ON COLUMN public.profiles.conta_status    IS
  'pendente = pré-cadastro sem senha | ativa = senha criada';
COMMENT ON COLUMN public.profiles.senha_criada_em IS
  'Timestamp em que o cliente definiu sua senha pela primeira vez';

-- ---------------------------------------------------------------------------
-- 4. NOVA COLUNA em planos
-- ---------------------------------------------------------------------------

ALTER TABLE public.planos
  ADD COLUMN whatsapp_msg_upgrade TEXT;

COMMENT ON COLUMN public.planos.whatsapp_msg_upgrade IS
  'Mensagem pré-definida para upgrade via WhatsApp (opcional)';

-- ---------------------------------------------------------------------------
-- 5. ÍNDICES
-- ---------------------------------------------------------------------------

CREATE INDEX idx_config_integracoes_chave
  ON public.config_integracoes(chave);

CREATE INDEX idx_profiles_conta_status
  ON public.profiles(conta_status)
  WHERE conta_status = 'pendente';
