-- =============================================================================
-- ANIMADO PETS — Migration 004: Fidelidade e integração Mercado Pago
-- Adiciona colunas de fidelidade em planos e assinaturas, mais índices de suporte.
-- NÃO altera nenhuma tabela, coluna, índice ou policy já existente.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. NOVAS COLUNAS EM planos
-- ---------------------------------------------------------------------------

ALTER TABLE public.planos
  ADD COLUMN meses_fidelidade        INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN mp_preapproval_plan_id  TEXT;

COMMENT ON COLUMN public.planos.meses_fidelidade IS
  '0 = mensal sem fidelidade, 6 = semestral, 12 = anual';
COMMENT ON COLUMN public.planos.mp_preapproval_plan_id IS
  'ID do plano de assinatura criado no Mercado Pago via API';

-- ---------------------------------------------------------------------------
-- 2. NOVAS COLUNAS EM assinaturas
-- ---------------------------------------------------------------------------

ALTER TABLE public.assinaturas
  ADD COLUMN mp_subscription_id      TEXT,
  ADD COLUMN data_fim_fidelidade      TIMESTAMPTZ,
  ADD COLUMN aviso_renovacao_enviado  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN multa_cancelamento       NUMERIC(10, 2);

COMMENT ON COLUMN public.assinaturas.mp_subscription_id IS
  'ID da assinatura (preapproval) criada no Mercado Pago';
COMMENT ON COLUMN public.assinaturas.data_fim_fidelidade IS
  'Data até quando o cliente tem fidelidade. NULL = mensal sem fidelidade.
   Ao renovar: semestral soma +6 meses, anual soma +12 meses.';
COMMENT ON COLUMN public.assinaturas.aviso_renovacao_enviado IS
  'Flag para controlar se o email de aviso de renovação já foi enviado (30 dias antes)';
COMMENT ON COLUMN public.assinaturas.multa_cancelamento IS
  'Valor da multa calculado no momento do cancelamento antecipado.
   Fórmula: meses_restantes × valor_por_envio × 0.5';

-- ---------------------------------------------------------------------------
-- 3. NOVOS ÍNDICES
-- ---------------------------------------------------------------------------

CREATE INDEX idx_assinaturas_mp_subscription_id
  ON public.assinaturas(mp_subscription_id);

CREATE INDEX idx_assinaturas_fidelidade
  ON public.assinaturas(data_fim_fidelidade, status)
  WHERE status = 'ativo' AND data_fim_fidelidade IS NOT NULL;

CREATE INDEX idx_assinaturas_aviso_renovacao
  ON public.assinaturas(data_fim_fidelidade, aviso_renovacao_enviado)
  WHERE aviso_renovacao_enviado = false AND data_fim_fidelidade IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 4. SEED — preenche meses_fidelidade nos planos existentes
--
-- O seed usa slugs simples ('box-animado', 'box-aventura'): um registro por
-- tipo de caixa com colunas de preço por periodicidade (preco_mensal,
-- preco_semestral, preco_anual). A periodicidade escolhida pelo assinante é
-- gravada em assinaturas.periodicidade; o meses_fidelidade do plano indica
-- o período base de fidelidade para assinaturas não-mensais criadas a partir
-- deste plano. Planos de tapete permanecem com meses_fidelidade = 0 (padrão).
-- ---------------------------------------------------------------------------

-- Caixas mensais (sem fidelidade)
UPDATE public.planos
  SET meses_fidelidade = 0
  WHERE slug IN ('box-animado', 'box-aventura');
