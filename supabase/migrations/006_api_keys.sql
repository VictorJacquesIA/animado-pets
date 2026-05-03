-- =============================================================================
-- Migration 006 — Tabela de API Keys para integrações externas
-- =============================================================================

-- Tabela de chaves de API
CREATE TABLE IF NOT EXISTS public.api_keys (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT        NOT NULL,
  key_prefix   TEXT        NOT NULL,      -- Primeiros 12 chars exibidos na UI
  key_hash     TEXT        NOT NULL,      -- SHA-256 da chave completa
  scopes       TEXT[]      NOT NULL DEFAULT '{}',
  active       BOOLEAN     NOT NULL DEFAULT TRUE,
  last_used_at TIMESTAMPTZ,
  created_by   UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: somente admin pode acessar
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access on api_keys"
  ON public.api_keys FOR ALL
  USING  (public.is_admin())
  WITH CHECK (public.is_admin());

-- Index para busca por hash (validação de requests externos)
CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_hash ON public.api_keys (key_hash);
CREATE        INDEX IF NOT EXISTS idx_api_keys_active ON public.api_keys (active);
