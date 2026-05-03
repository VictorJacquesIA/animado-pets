-- =============================================================================
-- ANIMADO PETS — Migration 003: Entregas, Leads de Tapete e melhorias
-- Executar APÓS as migrations 001 e 002.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. ENUM: status_entrega_enum
-- ---------------------------------------------------------------------------
CREATE TYPE public.status_entrega_enum AS ENUM (
  'aguardando_pagamento',
  'pagamento_confirmado',
  'separando',
  'enviado',
  'entregue',
  'devolvido'
);

-- ---------------------------------------------------------------------------
-- 2. COLUNAS NOVAS em assinaturas
-- ---------------------------------------------------------------------------
ALTER TABLE public.assinaturas
  ADD COLUMN endereco_id      UUID          REFERENCES public.enderecos(id),
  ADD COLUMN creditos_envio   INTEGER       NOT NULL DEFAULT 0,
  ADD COLUMN creditos_usados  INTEGER       NOT NULL DEFAULT 0,
  ADD COLUMN valor_por_envio  NUMERIC(10,2);

COMMENT ON COLUMN public.assinaturas.endereco_id IS
  'Endereço de entrega vinculado a esta assinatura';

COMMENT ON COLUMN public.assinaturas.creditos_envio IS
  'Total de envios contratados: mensal=1 (renova a cada ciclo), semestral=6, anual=12';

COMMENT ON COLUMN public.assinaturas.creditos_usados IS
  'Quantos envios já foram liberados/criados para o Bling';

COMMENT ON COLUMN public.assinaturas.valor_por_envio IS
  'Valor da NF-e por envio: preco_pago / num_meses do período contratado';

-- ---------------------------------------------------------------------------
-- 3. TABELA: entregas
-- Representa cada box física gerada por ciclo de assinatura.
-- ---------------------------------------------------------------------------
CREATE TABLE public.entregas (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assinatura_id         UUID NOT NULL REFERENCES public.assinaturas(id),
  user_id               UUID NOT NULL REFERENCES auth.users(id),

  -- Ciclo de referência (mês de competência, sempre dia 1):
  -- ex: '2025-08-01' = envio de agosto/2025
  ciclo                 DATE NOT NULL,

  status                public.status_entrega_enum NOT NULL DEFAULT 'aguardando_pagamento',

  -- Rastreamento
  codigo_rastreio       TEXT,
  transportadora        TEXT,
  url_rastreio          TEXT,

  -- Datas do fluxo
  data_envio            TIMESTAMPTZ,
  data_entrega_prev     TIMESTAMPTZ,
  data_entregue         TIMESTAMPTZ,

  -- Integração Bling (ERP/NF-e)
  bling_pedido_id       TEXT,
  bling_nfe_id          TEXT,
  bling_nfe_numero      TEXT,
  bling_nfe_url         TEXT,

  -- Logística
  peso_kg               NUMERIC(5, 2),

  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.entregas IS
  'Cada linha representa uma box física de um ciclo de assinatura';

COMMENT ON COLUMN public.entregas.ciclo IS
  'Data do mês de competência (sempre dia 1). Ex: 2025-08-01 = box de agosto';

COMMENT ON COLUMN public.entregas.bling_pedido_id IS
  'ID do pedido gerado no Bling ERP para emissão de NF-e e picking';

-- Índices individuais
CREATE INDEX idx_entregas_assinatura_id ON public.entregas(assinatura_id);
CREATE INDEX idx_entregas_user_id       ON public.entregas(user_id);
CREATE INDEX idx_entregas_ciclo         ON public.entregas(ciclo DESC);
CREATE INDEX idx_entregas_status        ON public.entregas(status);

-- Índice composto para o cron de envio (todo dia 20)
CREATE INDEX idx_entregas_status_ciclo  ON public.entregas(status, ciclo DESC);

-- Constraint: uma entrega por assinatura por ciclo
ALTER TABLE public.entregas
  ADD CONSTRAINT uq_entregas_assinatura_ciclo
  UNIQUE (assinatura_id, ciclo);

-- Trigger: atualiza updated_at automaticamente (função set_updated_at já existe)
CREATE TRIGGER set_entregas_updated_at
  BEFORE UPDATE ON public.entregas
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. TABELA: leads_tapete
-- Lista de espera para o lançamento dos tapetes higiênicos.
-- ---------------------------------------------------------------------------
CREATE TABLE public.leads_tapete (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome       TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.leads_tapete IS
  'Lista de espera para o lançamento dos planos de tapetes higiênicos';

-- Índice para buscas administrativas por e-mail
CREATE INDEX idx_leads_tapete_email ON public.leads_tapete(email);

-- ---------------------------------------------------------------------------
-- 5. ÍNDICE EXTRA em assinaturas para o cron do dia 20
-- Parcial: só registros ativos com créditos ainda disponíveis
-- ---------------------------------------------------------------------------
CREATE INDEX idx_assinaturas_creditos
  ON public.assinaturas(status, creditos_usados, creditos_envio)
  WHERE status = 'ativo';

-- ---------------------------------------------------------------------------
-- 6. RLS — entregas
-- ---------------------------------------------------------------------------
ALTER TABLE public.entregas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "entregas: leitura do dono ou admin"
  ON public.entregas FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.assinaturas a
      WHERE a.id = assinatura_id
        AND a.user_id = auth.uid()
    )
  );

-- INSERT/UPDATE/DELETE: apenas service role (webhook Bling/MP) e admin.
-- Service role bypassa RLS por padrão no Supabase.

CREATE POLICY "entregas: inserção apenas admin"
  ON public.entregas FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "entregas: atualização apenas admin"
  ON public.entregas FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "entregas: exclusão apenas admin"
  ON public.entregas FOR DELETE
  USING (public.is_admin());

-- GRANTs de entregas
GRANT SELECT ON public.entregas TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.entregas TO authenticated;

-- ---------------------------------------------------------------------------
-- 7. RLS — leads_tapete
-- INSERT público (anon pode se cadastrar na lista de espera sem autenticar)
-- SELECT apenas admin
-- ---------------------------------------------------------------------------
ALTER TABLE public.leads_tapete ENABLE ROW LEVEL SECURITY;

CREATE POLICY "leads_tapete: cadastro público (anon)"
  ON public.leads_tapete FOR INSERT
  WITH CHECK (true);

CREATE POLICY "leads_tapete: leitura apenas admin"
  ON public.leads_tapete FOR SELECT
  USING (public.is_admin());

CREATE POLICY "leads_tapete: atualização apenas admin"
  ON public.leads_tapete FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "leads_tapete: exclusão apenas admin"
  ON public.leads_tapete FOR DELETE
  USING (public.is_admin());

-- GRANTs de leads_tapete
GRANT INSERT ON public.leads_tapete TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leads_tapete TO authenticated;

-- ---------------------------------------------------------------------------
-- 8. SEED: conteudo_site — chaves iniciais da landing page
-- Idempotente: INSERT ... ON CONFLICT DO UPDATE
-- ---------------------------------------------------------------------------
INSERT INTO public.conteudo_site (chave, valor_texto, secao) VALUES
  ('hero_titulo',          'Uma caixinha de amor todo mês para o seu cão',                                            'hero'),
  ('hero_subtitulo',       'Petiscos artesanais, brinquedos e surpresas selecionados com carinho',                    'hero'),
  ('hero_social_proof',    'Tutores felizes',                                                                         'hero'),
  ('garantia_titulo',      'Seu pet não ficou feliz? A gente resolve.',                                               'garantia'),
  ('garantia_texto',       'Se algo não sair como esperado, nossa equipe está pronta para ajustar cada detalhe.',     'garantia'),
  ('faq_1_pergunta',       'O que vem na BOX Animado Pets?',                                                          'faq'),
  ('faq_1_resposta',       'Cada box vem com petiscos artesanais, brinquedo selecionado por porte e um item surpresa.','faq'),
  ('faq_2_pergunta',       'Posso cancelar quando quiser?',                                                           'faq'),
  ('faq_2_resposta',       'Sim! Você pode cancelar a qualquer momento pelo painel, sem multa e sem burocracia.',     'faq'),
  ('faq_3_pergunta',       'O frete é realmente grátis?',                                                             'faq'),
  ('faq_3_resposta',       'Sim! O frete está incluído no preço de todos os planos.',                                 'faq'),
  ('faq_4_pergunta',       'Quando minha box é enviada?',                                                             'faq'),
  ('faq_4_resposta',       'Todas as boxes são enviadas todo dia 20 de cada mês.',                                    'faq'),
  ('faq_5_pergunta',       'Posso pausar minha assinatura?',                                                          'faq'),
  ('faq_5_resposta',       'Sim! Você pode pausar por 1 ou 2 meses diretamente pelo painel.',                         'faq'),
  ('faq_6_pergunta',       'Quando os tapetes higiênicos estarão disponíveis?',                                       'faq'),
  ('faq_6_resposta',       'Em breve! Cadastre seu email para ser avisado assim que lançarmos.',                      'faq')
ON CONFLICT (chave) DO UPDATE SET
  valor_texto = EXCLUDED.valor_texto,
  secao       = EXCLUDED.secao,
  updated_at  = now();

-- Confirmação final
SELECT
  t.table_name,
  COUNT(c.column_name) AS colunas
FROM information_schema.tables t
JOIN information_schema.columns c
  ON c.table_name = t.table_name
  AND c.table_schema = 'public'
WHERE t.table_schema = 'public'
  AND t.table_type = 'BASE TABLE'
GROUP BY t.table_name
ORDER BY t.table_name;
