"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";
import { calcularMulta } from "@/lib/assinaturas/multa";
import { sendEmail, emailFinalizarCadastro } from "@/lib/email";

export type ClienteActionState = { success: boolean; error?: string; message?: string };

async function getAdminUserId() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

async function auditLog(userId: string, adminId: string | null, acao: string) {
  const supabase = createServiceClient();
  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:${acao}:user_id=${userId}`,
    tabela: "assinaturas",
    ip: null,
  });
}

// ---------------------------------------------------------------------------
// Cancelar
// ---------------------------------------------------------------------------

export async function adminCancelarAssinatura(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;
  const assinaturaId = formData.get("assinatura_id") as string;

  const { data: assinatura } = await supabase
    .from("assinaturas")
    .select("data_fim_fidelidade, valor_por_envio")
    .eq("id", assinaturaId)
    .single();

  const multa = assinatura ? calcularMulta(assinatura) : 0;

  const { error } = await supabase
    .from("assinaturas")
    .update({ status: "cancelado", multa_cancelamento: multa > 0 ? multa : null })
    .eq("id", assinaturaId);

  if (error) return { success: false, error: error.message };

  await auditLog(userId, adminId, "cancelar_assinatura");
  revalidatePath(`/admin/clientes/${userId}`);
  return { success: true, message: "Assinatura cancelada." };
}

// ---------------------------------------------------------------------------
// Reativar
// ---------------------------------------------------------------------------

export async function adminReativarAssinatura(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;
  const assinaturaId = formData.get("assinatura_id") as string;

  const { error } = await supabase
    .from("assinaturas")
    .update({ status: "ativo" })
    .eq("id", assinaturaId);

  if (error) return { success: false, error: error.message };

  await auditLog(userId, adminId, "reativar_assinatura");
  revalidatePath(`/admin/clientes/${userId}`);
  return { success: true, message: "Assinatura reativada." };
}

// ---------------------------------------------------------------------------
// Pausar
// ---------------------------------------------------------------------------

export async function adminPausarAssinatura(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;
  const assinaturaId = formData.get("assinatura_id") as string;

  const { error } = await supabase
    .from("assinaturas")
    .update({ status: "pausado" })
    .eq("id", assinaturaId);

  if (error) return { success: false, error: error.message };

  await auditLog(userId, adminId, "pausar_assinatura");
  revalidatePath(`/admin/clientes/${userId}`);
  return { success: true, message: "Assinatura pausada." };
}

// ---------------------------------------------------------------------------
// Trocar plano
// ---------------------------------------------------------------------------

export async function adminTrocarPlano(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;
  const assinaturaId = formData.get("assinatura_id") as string;
  const novoPlanoId = formData.get("plano_id") as string;

  if (!novoPlanoId) return { success: false, error: "Selecione um plano." };

  const { error } = await supabase
    .from("assinaturas")
    .update({ plano_id: novoPlanoId })
    .eq("id", assinaturaId);

  if (error) return { success: false, error: error.message };

  await auditLog(userId, adminId, `trocar_plano:novo=${novoPlanoId}`);
  revalidatePath(`/admin/clientes/${userId}`);
  return { success: true, message: "Plano alterado." };
}

// ---------------------------------------------------------------------------
// Aplicar desconto (sobrescreve valor_por_envio)
// ---------------------------------------------------------------------------

export async function adminAplicarDesconto(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;
  const assinaturaId = formData.get("assinatura_id") as string;
  const valorStr = formData.get("valor") as string;
  const valor = Number(valorStr);

  if (isNaN(valor) || valor < 0) return { success: false, error: "Valor inválido." };

  const { error } = await supabase
    .from("assinaturas")
    .update({ valor_por_envio: valor })
    .eq("id", assinaturaId);

  if (error) return { success: false, error: error.message };

  await auditLog(userId, adminId, `desconto:valor=${valor}`);
  revalidatePath(`/admin/clientes/${userId}`);
  return { success: true, message: `Valor alterado para R$ ${valor.toFixed(2)}.` };
}

// ---------------------------------------------------------------------------
// Estender trial
// ---------------------------------------------------------------------------

export async function adminEstenderTrial(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;
  const assinaturaId = formData.get("assinatura_id") as string;
  const dataRenovacao = formData.get("data_renovacao") as string;

  if (!dataRenovacao) return { success: false, error: "Data obrigatória." };

  const { error } = await supabase
    .from("assinaturas")
    .update({ status: "trial", data_renovacao: dataRenovacao })
    .eq("id", assinaturaId);

  if (error) return { success: false, error: error.message };

  await auditLog(userId, adminId, `estender_trial:ate=${dataRenovacao}`);
  revalidatePath(`/admin/clientes/${userId}`);
  return { success: true, message: "Trial estendido." };
}

// ---------------------------------------------------------------------------
// Editar dados do cliente (perfil + email auth)
// ---------------------------------------------------------------------------

export async function adminEditarCliente(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;
  const nome = (formData.get("nome") as string)?.trim() || undefined;
  const cpf = (formData.get("cpf") as string)?.trim() || null;
  const telefone = (formData.get("telefone") as string)?.trim() || null;
  const email = (formData.get("email") as string)?.trim() || null;

  const { error } = await supabase
    .from("profiles")
    .update({ nome, cpf, telefone })
    .eq("user_id", userId);

  if (error) return { success: false, error: error.message };

  if (email) {
    const { error: authError } = await supabase.auth.admin.updateUserById(userId, { email });
    if (authError) return { success: false, error: authError.message };
  }

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:editar_cliente:user_id=${userId}`,
    tabela: "profiles",
    ip: null,
  });

  revalidatePath(`/admin/clientes/${userId}`);
  return { success: true, message: "Dados atualizados." };
}

// ---------------------------------------------------------------------------
// Redefinir senha (envia recovery link por e-mail)
// ---------------------------------------------------------------------------

export async function adminRedefinirSenha(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;
  const email = formData.get("email") as string;

  if (!email) return { success: false, error: "E-mail do usuário não encontrado." };

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001";

  const { data, error } = await supabase.auth.admin.generateLink({
    type: "recovery",
    email,
    options: { redirectTo: `${appUrl}/dashboard` },
  });

  if (error || !data?.properties?.action_link) {
    return { success: false, error: error?.message ?? "Erro ao gerar link." };
  }

  await sendEmail({
    to: email,
    subject: "Redefina sua senha — Animado Pets",
    html: `<p>Clique no link abaixo para redefinir sua senha:</p><p><a href="${data.properties.action_link}">${data.properties.action_link}</a></p><p>Este link expira em 24 horas.</p>`,
  });

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:redefinir_senha:user_id=${userId}`,
    tabela: "profiles",
    ip: null,
  });

  return { success: true, message: "E-mail de redefinição enviado." };
}

// ---------------------------------------------------------------------------
// Reenviar e-mail de ativação (para contas pendentes)
// ---------------------------------------------------------------------------

export async function adminReenviarEmailAtivacao(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;
  const email = formData.get("email") as string;

  if (!email) return { success: false, error: "E-mail do usuário não encontrado." };

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001";

  const { data: profileData } = await supabase
    .from("profiles")
    .select("nome")
    .eq("user_id", userId)
    .maybeSingle();

  const { data: assinaturaData } = await supabase
    .from("assinaturas")
    .select("planos(nome)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase.auth.admin.generateLink({
    type: "recovery",
    email,
    options: { redirectTo: `${appUrl}/finalizar-cadastro` },
  });

  if (error || !data?.properties?.action_link) {
    return { success: false, error: error?.message ?? "Erro ao gerar link." };
  }

  const planoNome = (assinaturaData?.planos as { nome: string } | null)?.nome ?? "Box Pet";

  await sendEmail({
    to: email,
    subject: "Finalize seu cadastro — Animado Pets",
    html: emailFinalizarCadastro({
      nomeCliente: profileData?.nome ?? "Cliente",
      nomePlano: planoNome,
      link: data.properties.action_link,
      appUrl,
    }),
  });

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:reenviar_ativacao:user_id=${userId}`,
    tabela: "profiles",
    ip: null,
  });

  return { success: true, message: "E-mail de ativação reenviado." };
}

// ---------------------------------------------------------------------------
// Ativar conta manualmente
// ---------------------------------------------------------------------------

export async function adminAtivarConta(
  _prev: ClienteActionState,
  formData: FormData
): Promise<ClienteActionState> {
  const supabase = createServiceClient();
  const adminId = await getAdminUserId();
  const userId = formData.get("user_id") as string;

  const { error } = await supabase
    .from("profiles")
    .update({ conta_status: "ativa" })
    .eq("user_id", userId);

  if (error) return { success: false, error: error.message };

  await supabase.from("audit_logs").insert({
    user_id: adminId,
    acao: `admin:ativar_conta:user_id=${userId}`,
    tabela: "profiles",
    ip: null,
  });

  revalidatePath(`/admin/clientes/${userId}`);
  return { success: true, message: "Conta ativada manualmente." };
}
