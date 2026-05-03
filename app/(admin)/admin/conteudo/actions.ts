"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";

export type ConteudoActionState = { success: boolean; error?: string; message?: string; chave?: string };

async function getAdminUserId() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

// ---------------------------------------------------------------------------
// Salvar campo de conteúdo (UPSERT por chave)
// ---------------------------------------------------------------------------

export async function adminSalvarConteudo(
  _prev: ConteudoActionState,
  formData: FormData
): Promise<ConteudoActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();

  const chave = (formData.get("chave") as string)?.trim();
  const secao = (formData.get("secao") as string)?.trim();
  const valor_texto = (formData.get("valor_texto") as string) ?? null;

  if (!chave || !secao) return { success: false, error: "Chave e seção são obrigatórias." };

  const { error } = await supabase
    .from("conteudo_site")
    .upsert(
      {
        chave,
        secao,
        valor_texto: valor_texto || null,
        updated_by: adminId,
      },
      { onConflict: "chave" }
    );

  if (error) return { success: false, error: error.message };

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:editar_conteudo:chave=${chave}`,
    tabela: "conteudo_site",
    ip: null,
  });

  revalidatePath("/admin/conteudo");
  return { success: true, message: "Salvo.", chave };
}

// ---------------------------------------------------------------------------
// Upload de imagem de conteúdo
// ---------------------------------------------------------------------------

export async function adminSalvarImagemConteudo(
  _prev: ConteudoActionState,
  formData: FormData
): Promise<ConteudoActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();

  const chave = (formData.get("chave") as string)?.trim();
  const secao = (formData.get("secao") as string)?.trim();
  const imagem = formData.get("imagem") as File | null;

  if (!chave || !secao) return { success: false, error: "Chave e seção ausentes." };
  if (!imagem || imagem.size === 0) return { success: false, error: "Nenhuma imagem enviada." };

  const ext = imagem.name.split(".").pop() ?? "jpg";
  const path = `${secao}/${chave}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("conteudo")
    .upload(path, imagem, { upsert: true, contentType: imagem.type });

  if (uploadError) return { success: false, error: `Erro no upload: ${uploadError.message}` };

  const { data: urlData } = supabase.storage.from("conteudo").getPublicUrl(path);

  const { error } = await supabase
    .from("conteudo_site")
    .upsert(
      {
        chave,
        secao,
        valor_imagem_url: urlData.publicUrl,
        updated_by: adminId,
      },
      { onConflict: "chave" }
    );

  if (error) return { success: false, error: error.message };

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:upload_imagem_conteudo:chave=${chave}`,
    tabela: "conteudo_site",
    ip: null,
  });

  revalidatePath("/admin/conteudo");
  return { success: true, message: "Imagem salva.", chave };
}
