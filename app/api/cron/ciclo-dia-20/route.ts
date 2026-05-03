/**
 * GET /api/cron/ciclo-dia-20
 *
 * Dia 20 às 09:00 UTC (06:00 Brasília). Para cada entrega com
 * status = 'pagamento_confirmado' no ciclo deste mês:
 *  1. Cria pedido no Bling (criarPedido)
 *  2. Incrementa creditos_usados (semestral e anual)
 *  3. Insere audit_log por entrega
 *
 * Ao final: insere audit_log de conclusão + envia e-mail ao admin.
 * Proteção: Authorization: Bearer {CRON_SECRET}
 */

import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { criarPedido } from "@/lib/bling/pedidos";
import { sendEmail, emailAdminCiclo20 } from "@/lib/email";

function autorizarCron(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return true;
  return request.headers.get("authorization") === `Bearer ${cronSecret}`;
}

function cicloAtual(): string {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-01`;
}

function cicloDisplay(cicloDb: string): string {
  return cicloDb.slice(0, 7) + "-20";
}

export async function GET(request: Request) {
  if (!autorizarCron(request)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const adminEmail = process.env.ADMIN_EMAIL;
  const cicloDb = cicloAtual();

  // ── Busca todas as entregas confirmadas para este ciclo ───────────────────
  const { data: entregas, error } = await supabase
    .from("entregas")
    .select("id, assinatura_id, user_id")
    .eq("ciclo", cicloDb)
    .eq("status", "pagamento_confirmado");

  if (error) {
    console.error("[cron/ciclo-dia-20] Erro ao buscar entregas:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const lista = entregas ?? [];
  let sucesso = 0;
  let falhas = 0;

  // Busca periodicidades para saber quem incrementar
  const assinaturaIds = lista.map((e) => e.assinatura_id);
  const { data: assinaturas } = assinaturaIds.length
    ? await supabase
        .from("assinaturas")
        .select("id, periodicidade")
        .in("id", assinaturaIds)
    : { data: [] };

  const periodicidadeMap = new Map(
    (assinaturas ?? []).map((a) => [a.id, a.periodicidade])
  );

  // ── Processa cada entrega ─────────────────────────────────────────────────
  for (const entrega of lista) {
    const ok = await criarPedido(entrega.id);

    if (ok) {
      sucesso++;

      // Incrementa creditos_usados apenas para semestral e anual
      const periodicidade = periodicidadeMap.get(entrega.assinatura_id);
      if (periodicidade === "semestral" || periodicidade === "anual") {
        const { data: assData } = await supabase
          .from("assinaturas")
          .select("creditos_usados")
          .eq("id", entrega.assinatura_id)
          .single();
        if (assData) {
          await supabase
            .from("assinaturas")
            .update({ creditos_usados: assData.creditos_usados + 1 })
            .eq("id", entrega.assinatura_id);
        }
      }

      await supabase.from("audit_logs").insert({
        user_id: entrega.user_id,
        acao: `pedido_criado_bling:entrega=${entrega.id}`,
        tabela: "entregas",
      });
    } else {
      falhas++;
      console.error("[cron/ciclo-dia-20] Falha ao criar pedido:", entrega.id);
    }
  }

  // ── Audit log de conclusão ────────────────────────────────────────────────
  await supabase.from("audit_logs").insert({
    user_id: null,
    acao: `ciclo_dia_20_concluido:total=${lista.length},sucesso=${sucesso},erros=${falhas}`,
    tabela: "entregas",
  });

  // ── E-mail para o admin ───────────────────────────────────────────────────
  if (adminEmail) {
    await sendEmail({
      to: adminEmail,
      subject: `[Animado Pets] Ciclo ${cicloDisplay(cicloDb)} — ${sucesso} pedidos criados${falhas > 0 ? `, ${falhas} falhas` : ""}`,
      html: emailAdminCiclo20({
        cicloDisplay: cicloDisplay(cicloDb),
        total: lista.length,
        sucesso,
        erros: falhas,
      }),
    });
  }

  return NextResponse.json({
    ok: true,
    ciclo: cicloDb,
    total: lista.length,
    sucesso,
    falhas,
  });
}
