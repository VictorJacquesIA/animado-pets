/**
 * POST /api/webhooks/mercadopago
 *
 * Recebe notificações do Mercado Pago para eventos de assinatura (preapproval).
 * Verifica a assinatura HMAC-SHA256 obrigatória.
 *
 * Eventos tratados:
 *   - authorized (nova)    → ativa assinatura, insere pagamento + entrega + email boas-vindas
 *   - authorized (renovação) → insere pagamento, cria próxima entrega, renova fidelidade se expirou
 *   - cancelled            → cancela assinatura, calcula multa, envia e-mail
 *   - pending              → marca como inadimplente, insere pagamento recusado
 */

import { NextResponse } from "next/server";

import { createServiceClient } from "@/lib/supabase/server";
import { mp, type MpPreapprovalResponse } from "@/lib/mp/client";
import { calcularMulta } from "@/lib/assinaturas/multa";
import {
  sendEmail,
  emailBoasVindas,
  emailCancelamentoComMulta,
} from "@/lib/email";
import type { PeriodicidadeEnum } from "@/types/database";

// ---------------------------------------------------------------------------
// Verificação HMAC-SHA256
// ---------------------------------------------------------------------------

async function verifySignature(
  request: Request,
  dataId: string | null
): Promise<boolean> {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) {
    // Em dev sem secret configurado, pula verificação
    console.warn("[webhook-mp] PAYMENT_WEBHOOK_SECRET não configurado — pulando verificação");
    return true;
  }

  const signature = request.headers.get("x-signature");
  const requestId = request.headers.get("x-request-id");

  if (!signature || !requestId || !dataId) return false;

  // x-signature: "ts=1741343063,v1=<hash>"
  const parts: Record<string, string> = {};
  for (const part of signature.split(",")) {
    const [k, v] = part.split("=");
    if (k && v) parts[k.trim()] = v.trim();
  }

  const ts = parts["ts"];
  const v1 = parts["v1"];
  if (!ts || !v1) return false;

  const message = `id:${dataId};request-id:${requestId};ts:${ts};`;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message)
  );

  const computed = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return computed === v1;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Calcula o próximo dia 20: se hoje <= 18 → dia 20 deste mês; senão → dia 20 do mês seguinte */
function proximoDia20(): Date {
  const hoje = new Date();
  const dia = hoje.getDate();
  let mes = hoje.getMonth();
  let ano = hoje.getFullYear();

  if (dia <= 18) {
    // dia 20 deste mês
  } else {
    mes += 1;
    if (mes > 11) {
      mes = 0;
      ano += 1;
    }
  }
  return new Date(ano, mes, 20);
}

/** Data ISO do primeiro dia do mês referente ao dia 20 calculado */
function cicloParaEntrega(dia20: Date): string {
  return new Date(dia20.getFullYear(), dia20.getMonth(), 1)
    .toISOString()
    .slice(0, 10);
}

/** Adiciona N meses a uma data */
function addMeses(date: Date, meses: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + meses);
  return d;
}

/** Meses de fidelidade por periodicidade (quando plano.meses_fidelidade = 0) */
function mesesDaPeriodicidade(periodicidade: string): number {
  if (periodicidade === "semestral") return 6;
  if (periodicidade === "anual") return 12;
  return 0;
}

/** Calcula data_fim_fidelidade (null se sem fidelidade) */
function calcDataFimFidelidade(
  periodicidade: string,
  mesesPlano: number
): string | null {
  let meses = mesesPlano > 0 ? mesesPlano : mesesDaPeriodicidade(periodicidade);
  if (meses <= 0) return null;
  return addMeses(new Date(), meses).toISOString();
}

/** Formata data como "dia/mês/ano" em pt-BR */
function fmtData(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR");
}

/** Formata "início de <mês>" em pt-BR */
function fmtMesEntrega(dia20: Date): string {
  const mesNome = dia20.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return `início de ${mesNome}`;
}

// ---------------------------------------------------------------------------
// Handler principal
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const url = new URL(request.url);

  // MP envia o ID do recurso como ?data.id= (IPN v2) ou ?id= (v1)
  const dataId =
    url.searchParams.get("data.id") ??
    url.searchParams.get("id") ??
    null;

  const topic =
    url.searchParams.get("topic") ??
    url.searchParams.get("type") ??
    null;

  // ── Verifica assinatura HMAC ─────────────────────────────────────────────
  const isValid = await verifySignature(request, dataId);
  if (!isValid) {
    return NextResponse.json({ error: "Assinatura inválida" }, { status: 401 });
  }

  // ── Lê o body (pode ter data.id dentro também) ────────────────────────────
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    // body vazio é válido para IPN v1
  }

  const mpSubscriptionId =
    dataId ??
    (body?.data as Record<string, unknown>)?.id?.toString() ??
    (body?.id as string | undefined) ??
    null;

  // Só processamos eventos de preapproval (assinatura)
  if (topic !== "preapproval" && topic !== "subscription_preapproval") {
    return NextResponse.json({ received: true });
  }

  if (!mpSubscriptionId) {
    return NextResponse.json({ error: "ID não encontrado" }, { status: 400 });
  }

  // ── Busca dados atuais no MP ──────────────────────────────────────────────
  let preapproval: MpPreapprovalResponse;
  try {
    preapproval = await mp.buscarAssinatura(mpSubscriptionId);
  } catch (err) {
    console.error("[webhook-mp] Erro ao buscar preapproval:", err);
    return NextResponse.json({ error: "Falha ao consultar MP" }, { status: 502 });
  }

  // ── Processa evento ───────────────────────────────────────────────────────
  try {
    await handlePreapproval(preapproval);
  } catch (err) {
    console.error("[webhook-mp] handlePreapproval:", err);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

// ---------------------------------------------------------------------------
// Lógica de negócio
// ---------------------------------------------------------------------------

async function handlePreapproval(preapproval: MpPreapprovalResponse) {
  const serviceClient = createServiceClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://animadopets.com.br";

  // Busca a assinatura pelo external_reference (= assinatura.id) ou mp_subscription_id
  const assinaturaId = preapproval.external_reference;
  if (!assinaturaId) {
    console.warn("[webhook-mp] preapproval sem external_reference:", preapproval.id);
    return;
  }

  const { data: assinatura, error: assErr } = await serviceClient
    .from("assinaturas")
    .select("*, planos(*)")
    .eq("id", assinaturaId)
    .single();

  if (assErr || !assinatura) {
    console.error("[webhook-mp] assinatura não encontrada:", assinaturaId);
    return;
  }

  const plano = assinatura.planos as NonNullable<typeof assinatura.planos>;
  const assinaturaUserId = assinatura.user_id;

  // ── Audit log helper ─────────────────────────────────────────────────────
  async function audit(acao: string) {
    await serviceClient.from("audit_logs").insert({
      user_id: assinaturaUserId,
      acao,
      tabela: "assinaturas",
    });
  }

  // =========================================================================
  // STATUS: authorized
  // =========================================================================
  if (preapproval.status === "authorized") {
    const isNovaAssinatura = assinatura.status === "trial";

    if (isNovaAssinatura) {
      // ── PRIMEIRA APROVAÇÃO ─────────────────────────────────────────────
      const dataFimFidelidade = calcDataFimFidelidade(
        assinatura.periodicidade,
        plano.meses_fidelidade ?? 0
      );

      // Atualiza assinatura para ativo
      await serviceClient
        .from("assinaturas")
        .update({
          status: "ativo",
          mp_subscription_id: preapproval.id,
          data_renovacao: addMeses(new Date(), 1).toISOString(),
          data_fim_fidelidade: dataFimFidelidade,
        })
        .eq("id", assinaturaId);

      // Insere pagamento
      await serviceClient.from("pagamentos").insert({
        assinatura_id: assinaturaId,
        valor: preapproval.auto_recurring.transaction_amount,
        status: "aprovado",
        metodo: "cartao_credito",
        payload_mp: preapproval as unknown as Record<string, unknown>,
      });

      // Calcula ciclo e cria entrega
      const dia20 = proximoDia20();
      const ciclo = cicloParaEntrega(dia20);

      await serviceClient
        .from("entregas")
        .upsert(
          {
            assinatura_id: assinaturaId,
            user_id: assinatura.user_id,
            ciclo,
            status: "pagamento_confirmado",
          },
          { onConflict: "assinatura_id,ciclo", ignoreDuplicates: true }
        );

      // Busca profile para nome
      const { data: profile } = await serviceClient
        .from("profiles")
        .select("nome")
        .eq("user_id", assinatura.user_id)
        .single();

      const { data: authUser } = await serviceClient.auth.admin.getUserById(
        assinatura.user_id
      );

      const email = authUser?.user?.email ?? "";
      const nome = profile?.nome ?? "Cliente";
      const periLabel = {
        mensal: "Mensal",
        semestral: "Semestral",
        anual: "Anual",
      }[assinatura.periodicidade as PeriodicidadeEnum] ?? assinatura.periodicidade;

      if (email) {
        await sendEmail({
          to: email,
          subject: "Bem-vindo(a) à Animado Pets! Sua box está a caminho 🐾",
          html: emailBoasVindas({
            nomeCliente: nome,
            nomePlano: plano.nome,
            valorMensal: preapproval.auto_recurring.transaction_amount,
            dataEntrega: fmtMesEntrega(dia20),
            periodicidade: periLabel,
            dataFimFidelidade,
            appUrl,
          }),
        });
      }

      await audit("assinatura_ativada");
    } else {
      // ── RENOVAÇÃO MENSAL ───────────────────────────────────────────────
      // Insere pagamento de renovação
      await serviceClient.from("pagamentos").insert({
        assinatura_id: assinaturaId,
        valor: preapproval.auto_recurring.transaction_amount,
        status: "aprovado",
        metodo: "cartao_credito",
        payload_mp: preapproval as unknown as Record<string, unknown>,
      });

      // Atualiza data de renovação
      const novaRenovacao = addMeses(new Date(), 1).toISOString();

      // Renova fidelidade se já expirou
      let novaDataFimFidelidade = assinatura.data_fim_fidelidade;
      let novoAvisoFlag = assinatura.aviso_renovacao_enviado;

      if (assinatura.data_fim_fidelidade) {
        const fimFidelidade = new Date(assinatura.data_fim_fidelidade);
        if (new Date() >= fimFidelidade) {
          const meses = mesesDaPeriodicidade(assinatura.periodicidade);
          if (meses > 0) {
            novaDataFimFidelidade = addMeses(fimFidelidade, meses).toISOString();
            novoAvisoFlag = false;
          }
        }
      }

      await serviceClient
        .from("assinaturas")
        .update({
          data_renovacao: novaRenovacao,
          data_fim_fidelidade: novaDataFimFidelidade,
          aviso_renovacao_enviado: novoAvisoFlag,
        })
        .eq("id", assinaturaId);

      // Cria entrega para o próximo ciclo se não existir
      const dia20 = proximoDia20();
      const ciclo = cicloParaEntrega(dia20);

      await serviceClient
        .from("entregas")
        .upsert(
          {
            assinatura_id: assinaturaId,
            user_id: assinatura.user_id,
            ciclo,
            status: "pagamento_confirmado",
          },
          { onConflict: "assinatura_id,ciclo", ignoreDuplicates: true }
        );

      await audit("renovacao_mensal");
    }
  }

  // =========================================================================
  // STATUS: cancelled
  // =========================================================================
  else if (preapproval.status === "cancelled") {
    const multa = calcularMulta({
      data_fim_fidelidade: assinatura.data_fim_fidelidade,
      valor_por_envio: assinatura.valor_por_envio,
    });

    await serviceClient
      .from("assinaturas")
      .update({
        status: "cancelado",
        multa_cancelamento: multa > 0 ? multa : null,
      })
      .eq("id", assinaturaId);

    // Envia e-mail de multa se aplicável
    if (multa > 0 && assinatura.data_fim_fidelidade) {
      const { data: authUser } = await serviceClient.auth.admin.getUserById(
        assinatura.user_id
      );
      const email = authUser?.user?.email ?? "";
      const { data: profile } = await serviceClient
        .from("profiles")
        .select("nome")
        .eq("user_id", assinatura.user_id)
        .single();

      if (email) {
        await sendEmail({
          to: email,
          subject: "Sua assinatura foi cancelada — informações sobre multa",
          html: emailCancelamentoComMulta({
            nomeCliente: profile?.nome ?? "Cliente",
            nomePlano: plano.nome,
            multaValor: multa,
            dataFimFidelidade: assinatura.data_fim_fidelidade,
            appUrl,
          }),
        });
      }
    }

    await audit("assinatura_cancelada_mp");
  }

  // =========================================================================
  // STATUS: pending (pagamento pendente / recusado)
  // =========================================================================
  else if (preapproval.status === "pending") {
    await serviceClient
      .from("assinaturas")
      .update({ status: "inadimplente" })
      .eq("id", assinaturaId);

    await serviceClient.from("pagamentos").insert({
      assinatura_id: assinaturaId,
      valor: preapproval.auto_recurring.transaction_amount,
      status: "recusado",
      metodo: "cartao_credito",
      payload_mp: preapproval as unknown as Record<string, unknown>,
    });

    await audit("pagamento_pendente");
  }
}
