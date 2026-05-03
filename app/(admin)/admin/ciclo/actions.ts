"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { criarPedido } from "@/lib/bling/pedidos";

export type CicloActionState = { success: boolean; error?: string; message?: string; sucesso?: number; falhas?: number };

function cicloAtual(): string {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-01`;
}

export async function adminReprocessarFalhas(
  _prev: CicloActionState,
  _formData: FormData
): Promise<CicloActionState> {
  const supabase = createServiceClient();
  const cicloDb = cicloAtual();

  const { data: entregas, error } = await supabase
    .from("entregas")
    .select("id, user_id")
    .eq("ciclo", cicloDb)
    .eq("status", "erro_bling");

  if (error) return { success: false, error: error.message };
  if (!entregas || entregas.length === 0) {
    return { success: true, message: "Nenhuma falha para reprocessar.", sucesso: 0, falhas: 0 };
  }

  let sucesso = 0;
  let falhas = 0;

  for (const entrega of entregas) {
    const ok = await criarPedido(entrega.id);
    if (ok) sucesso++;
    else falhas++;
  }

  await supabase.from("audit_logs").insert({
    user_id: null,
    acao: `admin:reprocessar_falhas:ciclo=${cicloDb},sucesso=${sucesso},falhas=${falhas}`,
    tabela: "entregas",
  });

  revalidatePath("/admin/ciclo");
  return {
    success: true,
    message: `${sucesso} pedido(s) reprocessado(s)${falhas > 0 ? `, ${falhas} ainda com falha` : ""}.`,
    sucesso,
    falhas,
  };
}
