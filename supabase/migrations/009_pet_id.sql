-- Migration 009: Vincula cada assinatura ao pet do assinante.
-- Depende de: 001_schema.sql (tabelas assinaturas e pets).

ALTER TABLE public.assinaturas
  ADD COLUMN pet_id UUID REFERENCES public.pets(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.assinaturas.pet_id IS
  'Pet vinculado a esta assinatura. NULL para assinaturas anteriores a esta migration.';
