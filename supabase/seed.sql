-- =============================================================================
-- ANIMADO PETS — Seed: Planos de assinatura
-- Executar APÓS as migrations 001 e 002.
--
-- Idempotente: usa INSERT ... ON CONFLICT DO UPDATE para poder re-executar.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- PLANOS CAIXA (tipo: box)
-- ---------------------------------------------------------------------------

-- BOX ANIMADO — plano de entrada
INSERT INTO public.planos (
  slug,
  nome,
  descricao,
  tipo,
  preco_mensal,
  preco_semestral,
  preco_anual,
  features,
  ativo,
  ordem
) VALUES (
  'box-animado',
  'Box Animado',
  'O plano perfeito para começar a mimar seu cão com produtos artesanais selecionados todo mês.',
  'box',
  109.90,
  99.90,
  89.90,
  '[
    "2 petiscos artesanais 100% naturais",
    "1 brinquedo selecionado por porte",
    "1 item surpresa",
    "Cartão personalizado",
    "Dicas de saúde e bem-estar"
  ]'::jsonb,
  true,
  1
)
ON CONFLICT (slug) DO UPDATE SET
  nome              = EXCLUDED.nome,
  descricao         = EXCLUDED.descricao,
  tipo              = EXCLUDED.tipo,
  preco_mensal      = EXCLUDED.preco_mensal,
  preco_semestral   = EXCLUDED.preco_semestral,
  preco_anual       = EXCLUDED.preco_anual,
  features          = EXCLUDED.features,
  ativo             = EXCLUDED.ativo,
  ordem             = EXCLUDED.ordem;

-- BOX AVENTURA — plano premium
INSERT INTO public.planos (
  slug,
  nome,
  descricao,
  tipo,
  preco_mensal,
  preco_semestral,
  preco_anual,
  features,
  ativo,
  ordem
) VALUES (
  'box-aventura',
  'Box Aventura',
  'A experiência completa para cães cheios de energia. Mais petiscos, mais brinquedos, mais aventura!',
  'box',
  139.90,
  128.90,
  119.90,
  '[
    "4 petiscos artesanais premium",
    "2 brinquedos para estímulo mental",
    "1 item surpresa exclusivo",
    "Cartão personalizado"
  ]'::jsonb,
  true,
  2
)
ON CONFLICT (slug) DO UPDATE SET
  nome              = EXCLUDED.nome,
  descricao         = EXCLUDED.descricao,
  tipo              = EXCLUDED.tipo,
  preco_mensal      = EXCLUDED.preco_mensal,
  preco_semestral   = EXCLUDED.preco_semestral,
  preco_anual       = EXCLUDED.preco_anual,
  features          = EXCLUDED.features,
  ativo             = EXCLUDED.ativo,
  ordem             = EXCLUDED.ordem;

-- ---------------------------------------------------------------------------
-- TAPETES HIGIÊNICOS (tipo: tapete) — inativos, para uso futuro
-- Slugs por tamanho: tapete-p / tapete-m / tapete-g
-- ---------------------------------------------------------------------------

INSERT INTO public.planos (
  slug,
  nome,
  descricao,
  tipo,
  preco_mensal,
  preco_semestral,
  preco_anual,
  features,
  ativo,
  ordem
) VALUES (
  'tapete-p',
  'Tapetes Higiênicos — Pequeno',
  'Pacote mensal de tapetes higiênicos para cães de porte micro e pequeno (até 10 kg).',
  'tapete',
  NULL,
  NULL,
  NULL,
  '["Alta absorção", "Superfície antiderrapante", "Com atrativo olfativo", "Pacote mensal"]'::jsonb,
  false,
  10
)
ON CONFLICT (slug) DO UPDATE SET
  nome              = EXCLUDED.nome,
  descricao         = EXCLUDED.descricao,
  tipo              = EXCLUDED.tipo,
  preco_mensal      = EXCLUDED.preco_mensal,
  preco_semestral   = EXCLUDED.preco_semestral,
  preco_anual       = EXCLUDED.preco_anual,
  features          = EXCLUDED.features,
  ativo             = EXCLUDED.ativo,
  ordem             = EXCLUDED.ordem;

INSERT INTO public.planos (
  slug,
  nome,
  descricao,
  tipo,
  preco_mensal,
  preco_semestral,
  preco_anual,
  features,
  ativo,
  ordem
) VALUES (
  'tapete-m',
  'Tapetes Higiênicos — Médio',
  'Pacote mensal de tapetes higiênicos para cães de porte médio (10–25 kg).',
  'tapete',
  NULL,
  NULL,
  NULL,
  '["Alta absorção", "Superfície antiderrapante", "Com atrativo olfativo", "Pacote mensal"]'::jsonb,
  false,
  11
)
ON CONFLICT (slug) DO UPDATE SET
  nome              = EXCLUDED.nome,
  descricao         = EXCLUDED.descricao,
  tipo              = EXCLUDED.tipo,
  preco_mensal      = EXCLUDED.preco_mensal,
  preco_semestral   = EXCLUDED.preco_semestral,
  preco_anual       = EXCLUDED.preco_anual,
  features          = EXCLUDED.features,
  ativo             = EXCLUDED.ativo,
  ordem             = EXCLUDED.ordem;

INSERT INTO public.planos (
  slug,
  nome,
  descricao,
  tipo,
  preco_mensal,
  preco_semestral,
  preco_anual,
  features,
  ativo,
  ordem
) VALUES (
  'tapete-g',
  'Tapetes Higiênicos — Grande',
  'Pacote mensal de tapetes higiênicos para cães de porte grande e extra-grande (acima de 25 kg).',
  'tapete',
  NULL,
  NULL,
  NULL,
  '["Alta absorção", "Superfície antiderrapante", "Com atrativo olfativo", "Pacote mensal"]'::jsonb,
  false,
  12
)
ON CONFLICT (slug) DO UPDATE SET
  nome              = EXCLUDED.nome,
  descricao         = EXCLUDED.descricao,
  tipo              = EXCLUDED.tipo,
  preco_mensal      = EXCLUDED.preco_mensal,
  preco_semestral   = EXCLUDED.preco_semestral,
  preco_anual       = EXCLUDED.preco_anual,
  features          = EXCLUDED.features,
  ativo             = EXCLUDED.ativo,
  ordem             = EXCLUDED.ordem;

-- Confirmação
SELECT slug, nome, tipo, preco_mensal, ativo, ordem
FROM public.planos
ORDER BY ordem;
