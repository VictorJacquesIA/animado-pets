-- =============================================================================
-- ANIMADO PETS — Migration 005: Integração Bling ERP
-- Executar APÓS as migrations 001, 002, 003 e 004.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. NOVO ENUM VALUE: erro_bling em status_entrega_enum
-- Permite marcar entregas com falha na integração para retry manual.
-- ---------------------------------------------------------------------------
ALTER TYPE public.status_entrega_enum ADD VALUE IF NOT EXISTS 'erro_bling';

-- ---------------------------------------------------------------------------
-- 2. COLUNA bling_produto_id em planos
-- ID do produto criado no Bling (via POST /produtos).
-- Preenchido pelo admin ao executar "Sincronizar produtos".
-- ---------------------------------------------------------------------------
ALTER TABLE public.planos
  ADD COLUMN IF NOT EXISTS bling_produto_id TEXT;

COMMENT ON COLUMN public.planos.bling_produto_id IS
  'ID numérico do produto correspondente no Bling ERP (sincronizado via /api/bling/setup-planos)';

-- ---------------------------------------------------------------------------
-- 3. TABELA: bling_tokens
-- Armazena as credenciais OAuth2 do Bling (access_token + refresh_token).
-- Singleton: mantém apenas uma linha ativa (upsert com id fixo).
-- RLS habilitada sem políticas → apenas service role tem acesso.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bling_tokens (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  access_token  TEXT        NOT NULL,
  refresh_token TEXT        NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.bling_tokens IS
  'Token OAuth2 do Bling ERP. Singleton: upsert com ID fixo em lib/bling/auth.ts';

-- Trigger: mantém updated_at sincronizado automaticamente
CREATE TRIGGER set_bling_tokens_updated_at
  BEFORE UPDATE ON public.bling_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- RLS: habilitado SEM políticas → apenas service role (bypassa RLS) tem acesso.
-- Usuários autenticados e anônimos não conseguem ler/escrever esta tabela.
ALTER TABLE public.bling_tokens ENABLE ROW LEVEL SECURITY;

-- Índice para leitura do token mais recente
CREATE INDEX idx_bling_tokens_updated_at ON public.bling_tokens(updated_at DESC);

-- ---------------------------------------------------------------------------
-- 4. ÍNDICE EXTRA em entregas para busca por bling_pedido_id (webhook)
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_entregas_bling_pedido_id
  ON public.entregas(bling_pedido_id)
  WHERE bling_pedido_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Confirmação
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  RAISE NOTICE 'Migration 005 concluída: bling_tokens, planos.bling_produto_id, status_entrega_enum.erro_bling';
END $$;
