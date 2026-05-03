/**
 * lib/bling/produtos.ts
 *
 * Sincroniza os planos de box do Supabase como produtos no Bling ERP.
 *
 * Mapeamento fixo slug → código Bling:
 *   box-animado  → BOX-ANIMADO
 *   box-aventura → BOX-AVENTURA
 *
 * Executar uma vez na configuração inicial via painel /admin/bling.
 * Reexecutar sempre que alterar nome/preço de um plano.
 */

import { createServiceClient } from "@/lib/supabase/server";
import { blingFetch } from "./client";

// ---------------------------------------------------------------------------
// Tipos da API Bling v3
// ---------------------------------------------------------------------------

type BlingProdutoResumo = {
  id: number;
  codigo: string;
  nome: string;
};

type BlingProdutoListResponse = {
  data: BlingProdutoResumo[];
};

type BlingProdutoCriadoResponse = {
  data: { id: number };
};

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

/** Mapeamento fixo: slug do plano → código do produto no Bling */
const SLUG_PARA_CODIGO: Record<string, string> = {
  "box-animado": "BOX-ANIMADO",
  "box-aventura": "BOX-AVENTURA",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function buscarProdutoPorCodigo(
  codigo: string
): Promise<BlingProdutoResumo | null> {
  const res = await blingFetch<BlingProdutoListResponse>(
    `/produtos?codigo=${encodeURIComponent(codigo)}&page=1&limit=1`
  );
  return res.data?.length > 0 ? res.data[0] : null;
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

export type SincronizacaoResultado = {
  sincronizados: number;
  ignorados: number;
  erros: { slug: string; erro: string }[];
};

/**
 * Busca todos os planos de box ativos sem bling_produto_id e cria/atualiza
 * o produto correspondente no Bling. Salva o bling_produto_id no plano.
 *
 * Idempotente: se o produto já existe no Bling (por código), atualiza.
 */
export async function sincronizarProdutos(): Promise<SincronizacaoResultado> {
  const supabase = createServiceClient();

  const { data: planos } = await supabase
    .from("planos")
    .select("id, slug, nome, preco_mensal")
    .eq("tipo", "box")
    .eq("ativo", true);

  if (!planos?.length) {
    return { sincronizados: 0, ignorados: 0, erros: [] };
  }

  let sincronizados = 0;
  let ignorados = 0;
  const erros: { slug: string; erro: string }[] = [];

  for (const plano of planos) {
    const codigo = SLUG_PARA_CODIGO[plano.slug];

    if (!codigo) {
      ignorados++;
      continue;
    }

    try {
      const existente = await buscarProdutoPorCodigo(codigo);

      let blingId: number;

      if (existente) {
        // Atualiza produto existente com nome e preço do plano atual
        await blingFetch(`/produtos/${existente.id}`, {
          method: "PUT",
          body: JSON.stringify({
            nome: plano.nome,
            codigo,
            preco: plano.preco_mensal ?? 0,
            situacao: "A", // Ativo
          }),
        });
        blingId = existente.id;
      } else {
        // Cria produto novo
        const created = await blingFetch<BlingProdutoCriadoResponse>(
          "/produtos",
          {
            method: "POST",
            body: JSON.stringify({
              nome: plano.nome,
              codigo,
              preco: plano.preco_mensal ?? 0,
              tipo: "P", // Produto físico
              situacao: "A",
            }),
          }
        );
        blingId = created.data.id;
      }

      // Salva ID do produto Bling no plano
      await supabase
        .from("planos")
        .update({ bling_produto_id: String(blingId) })
        .eq("id", plano.id);

      sincronizados++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[bling-produtos] Erro ao sincronizar "${plano.slug}":`, msg);
      erros.push({ slug: plano.slug, erro: msg });
    }
  }

  return { sincronizados, ignorados, erros };
}
