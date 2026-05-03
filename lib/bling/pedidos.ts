/**
 * lib/bling/pedidos.ts
 *
 * Cria pedidos no Bling ERP para cada entrega aprovada.
 *
 * Fluxo:
 *   1. Busca entrega + assinatura + plano + endereco + profile + pet
 *   2. Cria ou busca contato no Bling
 *   3. POST /pedidos com itens, transporte e situacao "Em andamento" (id 6)
 *   4. Atualiza entrega: bling_pedido_id, status "separando"
 *   5. Insere audit_log "pedido_criado_bling"
 *
 * Retorna true em caso de sucesso, false em caso de erro.
 * Em caso de falha da API Bling, marca entrega como "erro_bling".
 */

import { createServiceClient } from "@/lib/supabase/server";
import { blingFetch } from "./client";
import { criarOuBuscarContato } from "./contatos";
import type {
  AssinaturaRow,
  PlanoRow,
  EntregaRow,
  StatusEntregaEnum,
} from "@/types/database";

// ---------------------------------------------------------------------------
// Tipos locais
// ---------------------------------------------------------------------------

type EntregaComJoins = EntregaRow & {
  assinaturas: AssinaturaRow & {
    planos: PlanoRow;
  };
};

type BlingPedidoCriadoResponse = {
  data: { id: number };
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function slugify(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);
}

function buildNumeroPedido(ciclo: string, entregaId: string, petNome: string): string {
  // ciclo: "2025-08-01" → "202508"
  const cicloAnoMes = ciclo.slice(0, 7).replace("-", "");
  const idCurto = entregaId.replace(/-/g, "").slice(0, 8);
  const petSlug = slugify(petNome);
  return `AP-${cicloAnoMes}-${idCurto}-${petSlug}`;
}

function buildDataPedido(ciclo: string): string {
  return `${ciclo.slice(0, 7)}-20`;
}

async function logAudit(
  supabase: ReturnType<typeof createServiceClient>,
  userId: string,
  acao: string
): Promise<void> {
  await supabase.from("audit_logs").insert({
    user_id: userId,
    acao,
    tabela: "entregas",
  });
}

async function marcarErro(
  supabase: ReturnType<typeof createServiceClient>,
  entregaId: string,
  userId: string,
  motivo: string
): Promise<void> {
  await supabase
    .from("entregas")
    .update({ status: "erro_bling" as StatusEntregaEnum })
    .eq("id", entregaId);

  await logAudit(supabase, userId, `erro_pedido_bling:${motivo.slice(0, 120)}`);
  console.error(`[bling-pedidos] ${motivo}`);
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

/**
 * Cria um pedido no Bling para a entrega informada.
 * Retorna true em caso de sucesso, false em caso de erro.
 */
export async function criarPedido(entregaId: string): Promise<boolean> {
  const supabase = createServiceClient();

  // ── 1. Busca entrega com assinatura e plano ───────────────────────────────
  const { data: entregaRaw, error: errEntrega } = await supabase
    .from("entregas")
    .select("*, assinaturas(*, planos(*))")
    .eq("id", entregaId)
    .single();

  if (errEntrega || !entregaRaw) {
    console.error(`[bling-pedidos] Entrega ${entregaId} não encontrada`);
    return false;
  }

  const entrega = entregaRaw as EntregaComJoins;
  const assinatura = entrega.assinaturas;
  const plano = assinatura.planos;
  const userId = assinatura.user_id;

  if (!plano.bling_produto_id) {
    await marcarErro(supabase, entregaId, userId, `Plano "${plano.slug}" sem bling_produto_id`);
    return false;
  }

  if (!assinatura.endereco_id) {
    await marcarErro(supabase, entregaId, userId, "Assinatura sem endereco_id");
    return false;
  }

  // ── 2. Busca endereço ──────────────────────────────────────────────────────
  const { data: endereco } = await supabase
    .from("enderecos")
    .select("*")
    .eq("id", assinatura.endereco_id)
    .single();

  if (!endereco) {
    await marcarErro(supabase, entregaId, userId, `Endereço ${assinatura.endereco_id} não encontrado`);
    return false;
  }

  // ── 3. Busca profile ───────────────────────────────────────────────────────
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (!profile) {
    await marcarErro(supabase, entregaId, userId, `Profile para user_id ${userId} não encontrado`);
    return false;
  }

  // ── 4. Busca pet (para o número do pedido) ────────────────────────────────
  const petNome = assinatura.pet_id
    ? (
        await supabase
          .from("pets")
          .select("nome")
          .eq("id", assinatura.pet_id)
          .single()
      ).data?.nome ?? "pet"
    : "pet";

  // ── 5. Cria ou busca contato no Bling ─────────────────────────────────────
  let blingContatoId: string;
  try {
    blingContatoId = await criarOuBuscarContato(profile, endereco);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await marcarErro(supabase, entregaId, userId, `Erro ao criar contato Bling: ${msg}`);
    return false;
  }

  // ── 6. Constrói e envia o pedido ──────────────────────────────────────────
  const numeroPedido = buildNumeroPedido(entrega.ciclo, entregaId, petNome);
  const dataPedido = buildDataPedido(entrega.ciclo);

  try {
    const response = await blingFetch<BlingPedidoCriadoResponse>("/pedidos", {
      method: "POST",
      body: JSON.stringify({
        numero: numeroPedido,
        data: dataPedido,
        contato: { id: Number(blingContatoId) },
        itens: [
          {
            produto: { id: Number(plano.bling_produto_id) },
            quantidade: 1,
            valor: assinatura.valor_por_envio ?? 0,
          },
        ],
        transporte: {
          fretePorConta: 0,
          endereco: {
            endereco: endereco.rua,
            numero: endereco.numero,
            bairro: endereco.bairro,
            cep: endereco.cep.replace(/\D/g, ""),
            municipio: endereco.cidade,
            uf: endereco.estado,
            pais: "Brasil",
            ...(endereco.complemento ? { complemento: endereco.complemento } : {}),
          },
        },
        situacao: { id: 6 }, // Em andamento
      }),
    });

    const blingPedidoId = String(response.data.id);

    await supabase
      .from("entregas")
      .update({
        bling_pedido_id: blingPedidoId,
        status: "separando" as StatusEntregaEnum,
      })
      .eq("id", entregaId);

    await logAudit(supabase, userId, "pedido_criado_bling");
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await marcarErro(supabase, entregaId, userId, `Erro ao criar pedido Bling: ${msg}`);
    return false;
  }
}
