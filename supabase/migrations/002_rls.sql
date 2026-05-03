-- =============================================================================
-- ANIMADO PETS — Migration 002: Row Level Security (RLS)
-- Executar APÓS a migration 001_schema.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- HABILITAR RLS EM TODAS AS TABELAS
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pets            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planos          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assinaturas     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagamentos      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enderecos       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conteudo_site   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs      ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- profiles
-- Usuário acessa apenas o próprio perfil. Admin acessa todos.
-- ---------------------------------------------------------------------------
CREATE POLICY "profiles: leitura própria ou admin"
  ON public.profiles FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "profiles: inserção do próprio usuário"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "profiles: atualização própria ou admin"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "profiles: exclusão apenas admin"
  ON public.profiles FOR DELETE
  USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- pets
-- Usuário acessa apenas seus próprios pets. Admin acessa todos.
-- ---------------------------------------------------------------------------
CREATE POLICY "pets: leitura própria ou admin"
  ON public.pets FOR SELECT
  USING (auth.uid() = owner_id OR public.is_admin());

CREATE POLICY "pets: inserção do próprio dono"
  ON public.pets FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "pets: atualização própria ou admin"
  ON public.pets FOR UPDATE
  USING (auth.uid() = owner_id OR public.is_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_admin());

CREATE POLICY "pets: exclusão própria ou admin"
  ON public.pets FOR DELETE
  USING (auth.uid() = owner_id OR public.is_admin());

-- ---------------------------------------------------------------------------
-- planos
-- Leitura pública (usuários precisam ver os planos sem autenticar).
-- Escrita restrita a admin.
-- ---------------------------------------------------------------------------
CREATE POLICY "planos: leitura pública"
  ON public.planos FOR SELECT
  USING (true);

CREATE POLICY "planos: inserção apenas admin"
  ON public.planos FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "planos: atualização apenas admin"
  ON public.planos FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "planos: exclusão apenas admin"
  ON public.planos FOR DELETE
  USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- assinaturas
-- Usuário lê apenas as próprias. Admin gerencia todas.
-- UPDATE/DELETE são restritos a admin — mudanças de status passam pelo backend.
-- ---------------------------------------------------------------------------
CREATE POLICY "assinaturas: leitura própria ou admin"
  ON public.assinaturas FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "assinaturas: inserção do próprio usuário"
  ON public.assinaturas FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "assinaturas: atualização apenas admin"
  ON public.assinaturas FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "assinaturas: exclusão apenas admin"
  ON public.assinaturas FOR DELETE
  USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- pagamentos
-- Usuário lê apenas pagamentos vinculados às suas assinaturas.
-- INSERT/UPDATE são realizados pelo backend via service role.
-- ---------------------------------------------------------------------------
CREATE POLICY "pagamentos: leitura via assinatura própria ou admin"
  ON public.pagamentos FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.assinaturas a
      WHERE a.id = assinatura_id
        AND a.user_id = auth.uid()
    )
  );

-- INSERT/UPDATE/DELETE ocorrem exclusivamente via service role (webhook handler).
-- Não criamos policies para escrita — apenas service role bypassa RLS.

-- ---------------------------------------------------------------------------
-- enderecos
-- Usuário gerencia apenas seus próprios endereços. Admin acessa todos.
-- ---------------------------------------------------------------------------
CREATE POLICY "enderecos: leitura própria ou admin"
  ON public.enderecos FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "enderecos: inserção do próprio usuário"
  ON public.enderecos FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "enderecos: atualização própria ou admin"
  ON public.enderecos FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "enderecos: exclusão própria ou admin"
  ON public.enderecos FOR DELETE
  USING (auth.uid() = user_id OR public.is_admin());

-- ---------------------------------------------------------------------------
-- conteudo_site
-- Leitura pública (conteúdo do site é público).
-- Escrita restrita a admin.
-- ---------------------------------------------------------------------------
CREATE POLICY "conteudo_site: leitura pública"
  ON public.conteudo_site FOR SELECT
  USING (true);

CREATE POLICY "conteudo_site: inserção apenas admin"
  ON public.conteudo_site FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "conteudo_site: atualização apenas admin"
  ON public.conteudo_site FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "conteudo_site: exclusão apenas admin"
  ON public.conteudo_site FOR DELETE
  USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- audit_logs
-- Usuário lê apenas seus próprios logs. Admin lê todos.
-- INSERT ocorre via triggers ou service role. UPDATE/DELETE: nunca.
-- ---------------------------------------------------------------------------
CREATE POLICY "audit_logs: leitura própria ou admin"
  ON public.audit_logs FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

-- Nenhuma policy de UPDATE/DELETE — logs são imutáveis.
-- INSERT via service role ou trigger SECURITY DEFINER.

-- ---------------------------------------------------------------------------
-- GRANT — garante que authenticated role pode usar as tabelas
-- (O service_role já tem acesso irrestrito por padrão no Supabase)
-- ---------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles       TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pets            TO authenticated;
GRANT SELECT                          ON public.planos          TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE          ON public.planos          TO authenticated;
GRANT SELECT, INSERT                  ON public.assinaturas     TO authenticated;
GRANT UPDATE, DELETE                  ON public.assinaturas     TO authenticated;
GRANT SELECT                          ON public.pagamentos      TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE  ON public.enderecos       TO authenticated;
GRANT SELECT                          ON public.conteudo_site   TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE          ON public.conteudo_site   TO authenticated;
GRANT SELECT                          ON public.audit_logs      TO authenticated;
