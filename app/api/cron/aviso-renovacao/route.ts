/**
 * GET /api/cron/aviso-renovacao
 *
 * Diário às 12:00 UTC. Envia aviso de renovação 30 dias antes do fim da fidelidade.
 * Proteção: Authorization: Bearer {CRON_SECRET}
 */

import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendEmail, emailAvisoRenovacao } from "@/lib/email";

function addMeses(date: Date, meses: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + meses);
  return d;
}

function mesesDaPeriodicidade(periodicidade: string): number {
  if (periodicidade === "semestral") return 6;
  if (periodicidade === "anual") return 12;
  return 0;
}

function autorizarCron(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return true;
  return request.headers.get("authorization") === `Bearer ${cronSecret}`;
}

export async function GET(request: Request) {
  if (!autorizarCron(request)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://animadopets.com.br";
  const hoje = new Date();
  const em30Dias = addMeses(hoje, 1);

  const { data: assinaturas, error } = await supabase
    .from("assinaturas")
    .select("*, planos(nome, meses_fidelidade)")
    .eq("status", "ativo")
    .eq("aviso_renovacao_enviado", false)
    .not("data_fim_fidelidade", "is", null)
    .lte("data_fim_fidelidade", em30Dias.toISOString())
    .gt("data_fim_fidelidade", hoje.toISOString());

  if (error) {
    console.error("[cron/aviso-renovacao] Erro:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const processadas: string[] = [];
  const erros: { id: string; erro: string }[] = [];

  for (const assinatura of assinaturas ?? []) {
    const plano = assinatura.planos as { nome: string; meses_fidelidade: number } | null;
    if (!plano || !assinatura.data_fim_fidelidade) continue;

    const meses =
      (plano.meses_fidelidade ?? 0) > 0
        ? plano.meses_fidelidade
        : mesesDaPeriodicidade(assinatura.periodicidade);

    const novaDataFim =
      meses > 0
        ? addMeses(new Date(assinatura.data_fim_fidelidade), meses).toISOString()
        : assinatura.data_fim_fidelidade;

    const { data: authUser } = await supabase.auth.admin.getUserById(assinatura.user_id);
    const email = authUser?.user?.email ?? "";
    if (!email) continue;

    const { data: profile } = await supabase
      .from("profiles")
      .select("nome")
      .eq("user_id", assinatura.user_id)
      .single();

    const periLabel =
      { mensal: "Mensal", semestral: "Semestral", anual: "Anual" }[
        assinatura.periodicidade as "mensal" | "semestral" | "anual"
      ] ?? assinatura.periodicidade;

    try {
      await sendEmail({
        to: email,
        subject: `Seu plano ${plano.nome} renova em 30 dias`,
        html: emailAvisoRenovacao({
          nomeCliente: profile?.nome ?? "Cliente",
          nomePlano: plano.nome,
          valorMensal: assinatura.valor_por_envio ?? 0,
          dataFimFidelidade: assinatura.data_fim_fidelidade,
          novaDataFim,
          periodicidade: periLabel,
          appUrl,
        }),
      });

      await supabase
        .from("assinaturas")
        .update({ aviso_renovacao_enviado: true })
        .eq("id", assinatura.id);

      await supabase.from("audit_logs").insert({
        user_id: assinatura.user_id,
        acao: "aviso_renovacao_enviado",
        tabela: "assinaturas",
      });

      processadas.push(assinatura.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      erros.push({ id: assinatura.id, erro: msg });
      console.error("[cron/aviso-renovacao] Erro ao processar:", assinatura.id, msg);
    }
  }

  return NextResponse.json({
    ok: true,
    processadas: processadas.length,
    erros: erros.length,
    detalhes: erros.length > 0 ? erros : undefined,
  });
}
