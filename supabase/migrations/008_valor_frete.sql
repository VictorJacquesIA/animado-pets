-- =============================================================================
-- ANIMADO PETS — Migration 008
-- Adiciona coluna valor_frete na tabela assinaturas
-- =============================================================================

ALTER TABLE public.assinaturas
  ADD COLUMN valor_frete NUMERIC(10, 2) NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.assinaturas.valor_frete IS
  'Valor do frete cobrado na assinatura por ciclo. 0 = frete grátis';
