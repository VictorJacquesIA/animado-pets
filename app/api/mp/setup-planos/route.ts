/**
 * POST /api/mp/setup-planos
 *
 * Rota protegida por admin. Executa UMA VEZ para sincronizar os planos ativos
 * do Supabase com o Mercado Pago (cria preapproval_plan por plano).
 *
 * Idempotente: pula planos que já têm mp_preapproval_plan_id.
 */

import { NextResponse } from "next/server";

import { createClient, createServiceClient } from "@/lib/supabase/server";
import { mp } from "@/lib/mp/client";

export async function POST() {
  // ── Auth: somente admin ──────────────────────────────────────────────────
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const isAdmin =
    (user.app_metadata as { role?: string } | undefined)?.role === "admin";
  if (!isAdmin) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://animadopets.com.br";

  // ── Busca planos ativos de box ───────────────────────────────────────────
  const serviceClient = createServiceClient();
  const { data: planos, error: planoError } = await serviceClient
    .from("planos")
    .select("*")
    .eq("tipo", "box")
    .eq("ativo", true)
    .order("ordem");

  if (planoError) {
    return NextResponse.json({ error: planoError.message }, { status: 500 });
  }

  const resultados: {
    plano: string;
    status: "criado" | "ja_sincronizado" | "sem_preco" | "erro";
    id: string | null;
    erro?: string;
  }[] = [];

  for (const plano of planos ?? []) {
    // Pula se já sincronizado
    if (plano.mp_preapproval_plan_id) {
      resultados.push({
        plano: plano.slug,
        status: "ja_sincronizado",
        id: plano.mp_preapproval_plan_id,
      });
      continue;
    }

    // Usa preco_mensal como valor base do plano no MP
    const valor = plano.preco_mensal;
    if (!valor) {
      resultados.push({ plano: plano.slug, status: "sem_preco", id: null });
      continue;
    }

    try {
      const mpPlano = await mp.criarPlano({
        reason: plano.nome,
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: valor,
          currency_id: "BRL",
        },
        back_url: `${appUrl}/assinatura/sucesso`,
        payment_methods_allowed: {
          payment_types: [{ id: "credit_card" }],
        },
      });

      // Salva o ID do plano MP no Supabase
      await serviceClient
        .from("planos")
        .update({ mp_preapproval_plan_id: mpPlano.id })
        .eq("id", plano.id);

      resultados.push({ plano: plano.slug, status: "criado", id: mpPlano.id });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      resultados.push({ plano: plano.slug, status: "erro", id: null, erro: msg });
    }
  }

  return NextResponse.json({ resultados });
}
