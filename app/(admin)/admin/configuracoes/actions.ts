"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";
import { sincronizarProdutos } from "@/lib/bling/produtos";

export type ConfigActionState = { success: boolean; error?: string; message?: string; chave?: string };

async function getAdminUserId() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function adminSalvarConfigIntegracao(
  _prev: ConfigActionState,
  formData: FormData
): Promise<ConfigActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();

  const chave = (formData.get("chave") as string)?.trim();
  const valor = (formData.get("valor") as string)?.trim() || null;

  if (!chave) return { success: false, error: "Chave ausente." };

  const { error } = await supabase
    .from("config_integracoes")
    .upsert({ chave, valor, descricao: null, updated_by: null }, { onConflict: "chave" });

  if (error) return { success: false, error: error.message };

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:salvar_config:chave=${chave}`,
    tabela: "config_integracoes",
    ip: null,
  });

  revalidatePath("/admin/configuracoes");
  return { success: true, message: "Salvo.", chave };
}

export async function adminSincronizarBling(
  _prev: ConfigActionState,
  _formData: FormData
): Promise<ConfigActionState> {
  try {
    await sincronizarProdutos();
    revalidatePath("/admin/configuracoes");
    return { success: true, message: "Produtos sincronizados com sucesso." };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Erro ao sincronizar produtos.",
    };
  }
}
