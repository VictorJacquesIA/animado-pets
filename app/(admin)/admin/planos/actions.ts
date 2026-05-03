"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";

export type PlanoActionState = { success: boolean; error?: string; message?: string };

async function getAdminUserId() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

// ---------------------------------------------------------------------------
// Salvar plano (UPDATE)
// ---------------------------------------------------------------------------

export async function adminSalvarPlano(
  _prev: PlanoActionState,
  formData: FormData
): Promise<PlanoActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();

  const id = formData.get("id") as string;
  const nome = (formData.get("nome") as string)?.trim();
  const descricao = (formData.get("descricao") as string)?.trim() || null;
  const precoMensalStr = formData.get("preco_mensal") as string;
  const precoSemestralStr = formData.get("preco_semestral") as string;
  const precoAnualStr = formData.get("preco_anual") as string;

  if (!id) return { success: false, error: "ID do plano ausente." };
  if (!nome) return { success: false, error: "Nome é obrigatório." };

  const preco_mensal = precoMensalStr ? Number(precoMensalStr) : null;
  const preco_semestral = precoSemestralStr ? Number(precoSemestralStr) : null;
  const preco_anual = precoAnualStr ? Number(precoAnualStr) : null;

  // Parse features array (sent as repeated "features[]" fields)
  const featuresRaw = formData.getAll("features[]") as string[];
  const features = featuresRaw.map((f) => f.trim()).filter(Boolean);

  // Handle image upload
  let imagem_url: string | null | undefined = undefined; // undefined = don't update
  const foto = formData.get("foto") as File | null;
  if (foto && foto.size > 0) {
    const ext = foto.name.split(".").pop() ?? "jpg";
    const path = `${id}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("planos")
      .upload(path, foto, { upsert: true, contentType: foto.type });
    if (uploadError) return { success: false, error: `Erro no upload: ${uploadError.message}` };
    const { data: urlData } = supabase.storage.from("planos").getPublicUrl(path);
    imagem_url = urlData.publicUrl;
  }

  const { error } = await supabase
    .from("planos")
    .update({
      nome,
      descricao,
      preco_mensal,
      preco_semestral,
      preco_anual,
      features,
      ...(imagem_url !== undefined ? { imagem_url } : {}),
    })
    .eq("id", id);

  if (error) return { success: false, error: error.message };

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:editar_plano:id=${id}`,
    tabela: "planos",
    ip: null,
  });

  revalidatePath("/admin/planos");
  return { success: true, message: "Plano salvo com sucesso." };
}

// ---------------------------------------------------------------------------
// Criar novo plano (INSERT)
// ---------------------------------------------------------------------------

export async function adminCriarPlano(
  _prev: PlanoActionState,
  formData: FormData
): Promise<PlanoActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();

  const nome = (formData.get("nome") as string)?.trim();
  const descricao = (formData.get("descricao") as string)?.trim() || null;
  const precoMensalStr = formData.get("preco_mensal") as string;
  const precoSemestralStr = formData.get("preco_semestral") as string;
  const precoAnualStr = formData.get("preco_anual") as string;
  const mesesFidelidadeStr = formData.get("meses_fidelidade") as string;

  if (!nome) return { success: false, error: "Nome é obrigatório." };

  // Gera slug a partir do nome
  const slug = nome
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const preco_mensal = precoMensalStr ? Number(precoMensalStr) : null;
  const preco_semestral = precoSemestralStr ? Number(precoSemestralStr) : null;
  const preco_anual = precoAnualStr ? Number(precoAnualStr) : null;
  const meses_fidelidade = mesesFidelidadeStr ? Number(mesesFidelidadeStr) : 0;

  const featuresRaw = formData.getAll("features[]") as string[];
  const features = featuresRaw.map((f) => f.trim()).filter(Boolean);

  // Determina próxima ordem
  const { data: lastPlano } = await supabase
    .from("planos")
    .select("ordem")
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();
  const ordem = (lastPlano?.ordem ?? 0) + 1;

  const { data: novo, error } = await supabase
    .from("planos")
    .insert({
      nome,
      slug,
      descricao,
      tipo: "box",
      preco_mensal,
      preco_semestral,
      preco_anual,
      meses_fidelidade,
      features,
      ativo: true,
      ordem,
      imagem_url: null,
      mp_preapproval_plan_id: null,
      bling_produto_id: null,
      whatsapp_msg_upgrade: null,
    })
    .select("id")
    .single();

  if (error) return { success: false, error: error.message };

  // Upload de imagem se fornecida
  const foto = formData.get("foto") as File | null;
  if (foto && foto.size > 0 && novo?.id) {
    const ext = foto.name.split(".").pop() ?? "jpg";
    const path = `${novo.id}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("planos")
      .upload(path, foto, { upsert: true, contentType: foto.type });
    if (!uploadError) {
      const { data: urlData } = supabase.storage.from("planos").getPublicUrl(path);
      await supabase.from("planos").update({ imagem_url: urlData.publicUrl }).eq("id", novo.id);
    }
  }

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:criar_plano:slug=${slug}`,
    tabela: "planos",
    ip: null,
  });

  revalidatePath("/admin/planos");
  return { success: true, message: `Plano "${nome}" criado com sucesso.` };
}

// ---------------------------------------------------------------------------
// Alternar ativo/inativo
// ---------------------------------------------------------------------------

export async function adminTogglePlano(
  _prev: PlanoActionState,
  formData: FormData
): Promise<PlanoActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();

  const id = formData.get("id") as string;
  const ativoStr = formData.get("ativo") as string;

  if (!id) return { success: false, error: "ID ausente." };

  const novoAtivo = ativoStr !== "true"; // toggle

  const { error } = await supabase
    .from("planos")
    .update({ ativo: novoAtivo })
    .eq("id", id);

  if (error) return { success: false, error: error.message };

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:toggle_plano:id=${id}:ativo=${novoAtivo}`,
    tabela: "planos",
    ip: null,
  });

  revalidatePath("/admin/planos");
  return { success: true, message: novoAtivo ? "Plano ativado." : "Plano desativado." };
}
