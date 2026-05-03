/**
 * POST /api/webhooks/bling
 *
 * Recebe notificações do Bling ERP sobre mudanças em pedidos e NF-es.
 *
 * Autenticação: verifica callbackToken no corpo contra BLING_WEBHOOK_SECRET.
 * Se BLING_WEBHOOK_SECRET não estiver configurado, pula verificação (dev).
 *
 * Eventos tratados:
 *   pedido.atualizado + situacao "Enviado em transporte"
 *     → status = 'enviado', código de rastreio, transportadora, data_envio
 *     → E-mail de rastreio pro cliente
 *
 *   pedido.atualizado + situacao "Entregue"
 *     → status = 'entregue', data_entregue
 *
 *   nfe.emitida
 *     → bling_nfe_id, bling_nfe_numero, bling_nfe_url
 *
 * Configurar no Bling:
 *   URL: {NEXT_PUBLIC_APP_URL}/api/webhooks/bling
 *   Token: valor de BLING_WEBHOOK_SECRET
 */

import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { blingFetch } from "@/lib/bling/client";
import { sendEmail, emailRastreio } from "@/lib/email";

// ---------------------------------------------------------------------------
// Tipos do payload Bling v3
// ---------------------------------------------------------------------------

type BlingWebhookBody = {
  callbackToken?: string;
  event: string;
  data: BlingPedidoData | BlingNFeData | Record<string, unknown>;
};

type BlingPedidoData = {
  id: number;
  situacao?: { id: number; nome: string };
};

type BlingPedidoDetalhes = {
  id: number;
  situacao?: { id: number; nome: string };
  transporte?: {
    codigoRastreamento?: string;
    url?: string;
    transportadora?: { nome?: string };
  };
};

type BlingPedidoDetalhesResponse = {
  data: BlingPedidoDetalhes;
};

type BlingNFeData = {
  id: number;
  numero?: string;
  linkDanfe?: string;
  pedido?: { id: number };
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function verificarToken(body: BlingWebhookBody): boolean {
  const secret = process.env.BLING_WEBHOOK_SECRET;
  if (!secret) {
    console.warn("[webhook-bling] BLING_WEBHOOK_SECRET não configurado — pulando verificação");
    return true;
  }
  return body.callbackToken === secret;
}

async function buscarPedidoDetalhes(
  pedidoId: number
): Promise<BlingPedidoDetalhes | null> {
  try {
    const res = await blingFetch<BlingPedidoDetalhesResponse>(
      `/pedidos/${pedidoId}`
    );
    return res.data;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Handlers por evento
// ---------------------------------------------------------------------------

async function handlePedidoAtualizado(data: BlingPedidoData): Promise<void> {
  const serviceClient = createServiceClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://animadopets.com.br";

  const situacaoNome = (data.situacao?.nome ?? "").toLowerCase();

  // Busca entrega pelo bling_pedido_id
  const { data: entrega } = await serviceClient
    .from("entregas")
    .select("id, user_id, assinatura_id")
    .eq("bling_pedido_id", String(data.id))
    .maybeSingle();

  if (!entrega) {
    console.warn(`[webhook-bling] Entrega não encontrada para pedido Bling ${data.id}`);
    return;
  }

  // ── "Enviado em transporte" ───────────────────────────────────────────────
  if (
    situacaoNome.includes("enviado em transporte") ||
    situacaoNome.includes("enviado")
  ) {
    // Busca detalhes completos do pedido para obter rastreio
    const detalhes = await buscarPedidoDetalhes(data.id);
    const transporte = detalhes?.transporte;

    const codigoRastreio = transporte?.codigoRastreamento ?? null;
    const transportadora = transporte?.transportadora?.nome ?? null;
    const urlRastreio = transporte?.url ?? null;

    await serviceClient
      .from("entregas")
      .update({
        status: "enviado",
        codigo_rastreio: codigoRastreio,
        transportadora,
        url_rastreio: urlRastreio,
        data_envio: new Date().toISOString(),
      })
      .eq("id", entrega.id);

    await serviceClient.from("audit_logs").insert({
      user_id: entrega.user_id,
      acao: "entrega_enviada_bling",
      tabela: "entregas",
    });

    // Envia e-mail com rastreio se tiver código
    if (codigoRastreio) {
      try {
        const { data: authUser } = await serviceClient.auth.admin.getUserById(
          entrega.user_id
        );
        const email = authUser?.user?.email ?? "";

        const { data: profile } = await serviceClient
          .from("profiles")
          .select("nome")
          .eq("user_id", entrega.user_id)
          .single();

        // Busca nome do plano via assinatura
        const { data: assinatura } = await serviceClient
          .from("assinaturas")
          .select("planos(nome)")
          .eq("id", entrega.assinatura_id)
          .single();

        const nomePlano =
          (assinatura?.planos as { nome?: string } | null)?.nome ??
          "Animado Pets";

        if (email) {
          await sendEmail({
            to: email,
            subject: "Sua box Animado Pets saiu para entrega! 🐾",
            html: emailRastreio({
              nomeCliente: profile?.nome ?? "Cliente",
              nomePlano,
              codigoRastreio,
              transportadora: transportadora ?? "Transportadora",
              urlRastreio,
              appUrl,
            }),
          });
        }
      } catch (err) {
        console.error("[webhook-bling] Erro ao enviar e-mail de rastreio:", err);
      }
    }
  }

  // ── "Entregue" ─────────────────────────────────────────────────────────────
  else if (situacaoNome.includes("entregue")) {
    await serviceClient
      .from("entregas")
      .update({
        status: "entregue",
        data_entregue: new Date().toISOString(),
      })
      .eq("id", entrega.id);

    await serviceClient.from("audit_logs").insert({
      user_id: entrega.user_id,
      acao: "entrega_confirmada_bling",
      tabela: "entregas",
    });
  }
}

async function handleNfeEmitida(data: BlingNFeData): Promise<void> {
  const serviceClient = createServiceClient();

  if (!data.pedido?.id) {
    console.warn("[webhook-bling] nfe.emitida sem pedido.id:", data.id);
    return;
  }

  const { data: entrega } = await serviceClient
    .from("entregas")
    .select("id, user_id")
    .eq("bling_pedido_id", String(data.pedido.id))
    .maybeSingle();

  if (!entrega) {
    console.warn(
      `[webhook-bling] Entrega não encontrada para NF-e (pedido ${data.pedido.id})`
    );
    return;
  }

  await serviceClient
    .from("entregas")
    .update({
      bling_nfe_id: String(data.id),
      bling_nfe_numero: data.numero ?? null,
      bling_nfe_url: data.linkDanfe ?? null,
    })
    .eq("id", entrega.id);

  await serviceClient.from("audit_logs").insert({
    user_id: entrega.user_id,
    acao: "nfe_emitida_bling",
    tabela: "entregas",
  });
}

// ---------------------------------------------------------------------------
// Handler principal
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  let body: BlingWebhookBody;

  try {
    body = (await request.json()) as BlingWebhookBody;
  } catch {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }

  // ── Verificação de autenticidade ─────────────────────────────────────────
  if (!verificarToken(body)) {
    return NextResponse.json({ error: "Token inválido" }, { status: 401 });
  }

  const { event, data } = body;

  try {
    if (event === "pedido.atualizado") {
      await handlePedidoAtualizado(data as BlingPedidoData);
    } else if (event === "nfe.emitida") {
      await handleNfeEmitida(data as BlingNFeData);
    } else {
      // Evento desconhecido — aceita sem processar (evita reentregas do Bling)
      console.info(`[webhook-bling] Evento ignorado: ${event}`);
    }
  } catch (err) {
    console.error(`[webhook-bling] Erro ao processar evento "${event}":`, err);
    // Retorna 200 mesmo em erro interno para evitar reentregas infinitas
    // O erro já foi logado — investigar manualmente
  }

  return NextResponse.json({ received: true });
}
