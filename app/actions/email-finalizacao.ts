"use server";

import { createClient, createServiceClient } from "@/lib/supabase/server";
import { sendEmail, emailFinalizarCadastro } from "@/lib/email";

type ActionState = { success: boolean; error?: string; message?: string };

// ---------------------------------------------------------------------------
// Gera link de recuperação e envia email para o usuário criar sua senha
// ---------------------------------------------------------------------------
export async function reenviarEmailFinalizacao(): Promise<ActionState> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) return { success: false, error: "Não autenticado." };

  const serviceClient = createServiceClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://animadopets.com.br";

  const { data: linkData, error: linkError } =
    await serviceClient.auth.admin.generateLink({
      type: "recovery",
      email: user.email,
      options: {
        redirectTo: `${appUrl}/auth/callback?next=/finalizar-cadastro`,
      },
    });

  if (linkError || !linkData?.properties?.action_link) {
    console.error("[reenviarEmailFinalizacao] generateLink:", linkError);
    return { success: false, error: "Erro ao gerar link. Tente novamente." };
  }

  const { data: profile } = await serviceClient
    .from("profiles")
    .select("nome")
    .eq("user_id", user.id)
    .maybeSingle();

  const { data: ass } = await serviceClient
    .from("assinaturas")
    .select("planos(nome)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nomePlano =
    (ass?.planos as { nome: string } | null)?.nome ?? "Animado Box";

  await sendEmail({
    to: user.email,
    subject: "Crie sua senha — Animado Pets 🐾",
    html: emailFinalizarCadastro({
      nomeCliente: profile?.nome ?? "Cliente",
      nomePlano,
      link: linkData.properties.action_link,
      appUrl,
    }),
  });

  await serviceClient.from("audit_logs").insert({
    user_id: user.id,
    acao: "email_finalizacao_reenviado",
    tabela: "profiles",
    ip: null,
  });

  return { success: true, message: "E-mail reenviado! Verifique sua caixa de entrada." };
}

// ---------------------------------------------------------------------------
// Marca conta como ativa após o usuário criar sua senha
// ---------------------------------------------------------------------------
export async function marcarContaAtiva(): Promise<ActionState> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Não autenticado." };

  const serviceClient = createServiceClient();

  const { error } = await serviceClient
    .from("profiles")
    .update({
      conta_status: "ativa",
      senha_criada_em: new Date().toISOString(),
    })
    .eq("user_id", user.id);

  if (error) {
    console.error("[marcarContaAtiva]", error);
    return { success: false, error: "Erro ao ativar conta." };
  }

  await serviceClient.from("audit_logs").insert({
    user_id: user.id,
    acao: "senha_criada",
    tabela: "profiles",
    ip: null,
  });

  return { success: true };
}
