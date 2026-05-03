/**
 * POST /api/mp/upgrade-assinatura
 *
 * Atualiza a periodicidade de uma assinatura existente.
 * 1. Valida autenticação
 * 2. Busca assinatura + plano no banco
 * 3. Determina novo valor mensal conforme nova periodicidade
 * 4. Atualiza preapproval no MP via PATCH
 * 5. Atualiza assinatura no banco (periodicidade, valor_por_envio, creditos_envio, data_fim_fidelidade)
 * 6. Insere audit_log
 */

import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient, createServiceClient } from "@/lib/supabase/server";
import { mp } from "@/lib/mp/client";

const schema = z.object({
  assinaturaId: z.string().uuid(),
  novaPeriodicidade: z.enum(["mensal", "semestral", "anual"]),
});

function mesesFidelidadePorPeriodicidade(p: string): number {
  if (p === "semestral") return 6;
  if (p === "anual") return 12;
  return 0;
}

function creditosPorPeriodicidade(p: string): number {
  if (p === "semestral") return 6;
  if (p === "anual") return 12;
  return 1;
}

function addMeses(date: Date, meses: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + meses);
  return d;
}

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { assinaturaId, novaPeriodicidade } = parsed.data;
  const serviceClient = createServiceClient();

  // ── Busca assinatura + plano ─────────────────────────────────────────────
  const { data: assinatura, error: assErr } = await serviceClient
    .from("assinaturas")
    .select("*, planos(*)")
    .eq("id", assinaturaId)
    .eq("user_id", user.id)
    .single();

  if (assErr || !assinatura) {
    return NextResponse.json({ error: "Assinatura não encontrada" }, { status: 404 });
  }

  if (assinatura.status !== "ativo") {
    return NextResponse.json({ error: "Assinatura não está ativa" }, { status: 400 });
  }

  if (assinatura.periodicidade === novaPeriodicidade) {
    return NextResponse.json({ error: "Periodicidade igual à atual" }, { status: 400 });
  }

  const plano = assinatura.planos as { nome: string; preco_mensal: number | null; preco_semestral: number | null; preco_anual: number | null };

  const precoMap: Record<string, number | null> = {
    mensal: plano.preco_mensal,
    semestral: plano.preco_semestral,
    anual: plano.preco_anual,
  };
  const novoValor = precoMap[novaPeriodicidade];

  if (!novoValor) {
    return NextResponse.json(
      { error: "Periodicidade não disponível para este plano" },
      { status: 400 }
    );
  }

  const novoValorTotal = novoValor + (assinatura.valor_frete ?? 0);

  // ── Atualiza MP ──────────────────────────────────────────────────────────
  if (assinatura.mp_subscription_id) {
    try {
      await mp.atualizarAssinatura(assinatura.mp_subscription_id, {
        reason: `${plano.nome} – ${novaPeriodicidade.charAt(0).toUpperCase() + novaPeriodicidade.slice(1)}`,
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: novoValorTotal,
          currency_id: "BRL",
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[upgrade-assinatura] MP:", msg);
      return NextResponse.json(
        { error: "Erro ao atualizar assinatura no Mercado Pago. Tente novamente." },
        { status: 502 }
      );
    }
  }

  // ── Atualiza banco ───────────────────────────────────────────────────────
  const mesesFidelidade = mesesFidelidadePorPeriodicidade(novaPeriodicidade);
  const novaDataFimFidelidade =
    mesesFidelidade > 0
      ? addMeses(new Date(), mesesFidelidade).toISOString()
      : null;

  await serviceClient
    .from("assinaturas")
    .update({
      periodicidade: novaPeriodicidade,
      valor_por_envio: novoValor,
      creditos_envio: creditosPorPeriodicidade(novaPeriodicidade),
      data_fim_fidelidade: novaDataFimFidelidade,
      aviso_renovacao_enviado: false,
    })
    .eq("id", assinaturaId);

  await serviceClient.from("audit_logs").insert({
    user_id: user.id,
    acao: `upgrade_assinatura:${assinatura.periodicidade}→${novaPeriodicidade}`,
    tabela: "assinaturas",
    ip: null,
  });

  return NextResponse.json({ success: true });
}
