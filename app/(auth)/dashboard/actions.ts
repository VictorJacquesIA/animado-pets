"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import {
  sendEmail,
  emailCancelamentoComMulta,
  emailPausarAssinatura,
  emailCancelamentoSemMulta,
} from "@/lib/email";
import { calcularMulta } from "@/lib/assinaturas/multa";

// ---------------------------------------------------------------------------
// Estado retornado pelas Server Actions
// ---------------------------------------------------------------------------
export type ActionState = {
  success: boolean;
  error?: string;
  message?: string;
};

// ---------------------------------------------------------------------------
// Salvar Pet
// ---------------------------------------------------------------------------

const PetSchema = z.object({
  id: z.string().uuid().optional(),
  nome: z.string().min(1, "Nome é obrigatório"),
  raca: z.string().nullable().optional(),
  porte: z.enum(["pequeno", "medio", "grande"]),
  peso: z.number().positive("Peso deve ser positivo").nullable().optional(),
  data_nascimento: z.string().nullable().optional(),
  genero: z.enum(["macho", "femea"]),
});

export async function salvarPet(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado" };

  const pesoRaw = formData.get("peso") as string;

  const parsed = PetSchema.safeParse({
    id: (formData.get("id") as string) || undefined,
    nome: formData.get("nome"),
    raca: (formData.get("raca") as string) || null,
    porte: formData.get("porte"),
    peso: pesoRaw ? Number(pesoRaw) : null,
    data_nascimento: (formData.get("data_nascimento") as string) || null,
    genero: formData.get("genero"),
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const { id, raca, peso, data_nascimento, ...rest } = parsed.data;

  // Normalise optional fields: undefined → null for DB insert
  const petData = {
    ...rest,
    raca: raca ?? null,
    peso: peso ?? null,
    data_nascimento: data_nascimento ?? null,
  };

  if (id) {
    const { error } = await supabase
      .from("pets")
      .update(petData)
      .eq("id", id)
      .eq("owner_id", user.id);
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase
      .from("pets")
      .insert({ ...petData, owner_id: user.id });
    if (error) return { success: false, error: error.message };
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    acao: id ? "pet_atualizado" : "pet_criado",
    tabela: "pets",
    ip: null,
  });

  revalidatePath("/dashboard");
  return { success: true, message: "Dados do pet salvos com sucesso!" };
}

// ---------------------------------------------------------------------------
// Salvar Perfil
// ---------------------------------------------------------------------------

const PerfilSchema = z.object({
  nome: z.string().min(2, "Nome deve ter ao menos 2 caracteres"),
  cpf: z.string().nullable().optional(),
  telefone: z.string().nullable().optional(),
});

export async function salvarPerfil(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado" };

  const parsed = PerfilSchema.safeParse({
    nome: formData.get("nome"),
    cpf: (formData.get("cpf") as string) || null,
    telefone: (formData.get("telefone") as string) || null,
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const { cpf, telefone, ...rest } = parsed.data;
  const profileData = { ...rest, cpf: cpf ?? null, telefone: telefone ?? null };

  const { error } = await supabase
    .from("profiles")
    .update(profileData)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    acao: "perfil_atualizado",
    tabela: "profiles",
    ip: null,
  });

  revalidatePath("/dashboard");
  return { success: true, message: "Perfil atualizado!" };
}

// ---------------------------------------------------------------------------
// Salvar Endereço
// ---------------------------------------------------------------------------

const EnderecoSchema = z.object({
  id: z.string().uuid().optional(),
  cep: z.string().min(8, "CEP inválido"),
  rua: z.string().min(1, "Rua é obrigatória"),
  numero: z.string().min(1, "Número é obrigatório"),
  complemento: z.string().nullable().optional(),
  bairro: z.string().min(1, "Bairro é obrigatório"),
  cidade: z.string().min(1, "Cidade é obrigatória"),
  estado: z.string().min(2, "Estado inválido").max(2, "Estado inválido"),
});

export async function salvarEndereco(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado" };

  const parsed = EnderecoSchema.safeParse({
    id: (formData.get("id") as string) || undefined,
    cep: (formData.get("cep") as string)?.replace(/\D/g, ""),
    rua: formData.get("rua"),
    numero: formData.get("numero"),
    complemento: (formData.get("complemento") as string) || null,
    bairro: formData.get("bairro"),
    cidade: formData.get("cidade"),
    estado: formData.get("estado"),
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const { id, complemento, ...rest } = parsed.data;
  const endData = { ...rest, complemento: complemento ?? null };
  let enderecoId = id;

  if (id) {
    const { error } = await supabase
      .from("enderecos")
      .update(endData)
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { success: false, error: error.message };
  } else {
    const { data: newEnd, error } = await supabase
      .from("enderecos")
      .insert({ ...endData, user_id: user.id })
      .select("id")
      .single();
    if (error) return { success: false, error: error.message };
    enderecoId = newEnd.id;
  }

  // Vincula o endereço à assinatura ativa
  if (enderecoId) {
    await supabase
      .from("assinaturas")
      .update({ endereco_id: enderecoId })
      .eq("user_id", user.id)
      .in("status", ["ativo", "pausado"]);
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    acao: id ? "endereco_atualizado" : "endereco_criado",
    tabela: "enderecos",
    ip: null,
  });

  revalidatePath("/dashboard");
  return { success: true, message: "Endereço salvo com sucesso!" };
}

// ---------------------------------------------------------------------------
// Pausar Assinatura
// ---------------------------------------------------------------------------

export async function pausarAssinatura(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado" };

  const meses = Number(formData.get("meses")) as 1 | 2;
  if (![1, 2].includes(meses)) {
    return { success: false, error: "Selecione 1 ou 2 meses" };
  }

  const { data: assinatura, error: fetchErr } = await supabase
    .from("assinaturas")
    .select("id")
    .eq("user_id", user.id)
    .eq("status", "ativo")
    .maybeSingle();

  if (fetchErr || !assinatura) {
    return { success: false, error: "Assinatura ativa não encontrada" };
  }

  const { error } = await supabase
    .from("assinaturas")
    .update({ status: "pausado" })
    .eq("id", assinatura.id);

  if (error) return { success: false, error: error.message };

  const { data: profile } = await supabase
    .from("profiles")
    .select("nome")
    .eq("user_id", user.id)
    .maybeSingle();

  if (user.email) {
    await sendEmail({
      to: user.email,
      subject: "Sua assinatura foi pausada — Animado Pets",
      html: emailPausarAssinatura({
        nomeCliente: profile?.nome ?? "Cliente",
        meses: meses as 1 | 2,
        appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001",
      }),
    });
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    acao: `assinatura_pausada_${meses}meses`,
    tabela: "assinaturas",
    ip: null,
  });

  revalidatePath("/dashboard");
  return {
    success: true,
    message: `Assinatura pausada por ${meses} ${meses === 1 ? "mês" : "meses"}!`,
  };
}

// ---------------------------------------------------------------------------
// Cancelar Assinatura
// ---------------------------------------------------------------------------

export async function cancelarAssinatura(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Não autenticado" };

  const motivo = (formData.get("motivo") as string) ?? "";

  const { data: assinatura, error: fetchErr } = await supabase
    .from("assinaturas")
    .select("id, plano_id, data_fim_fidelidade, valor_por_envio")
    .eq("user_id", user.id)
    .in("status", ["ativo", "pausado"])
    .maybeSingle();

  if (fetchErr || !assinatura) {
    return { success: false, error: "Assinatura não encontrada" };
  }

  const multa = calcularMulta(assinatura);

  const { error } = await supabase
    .from("assinaturas")
    .update({
      status: "cancelado",
      multa_cancelamento: multa > 0 ? multa : null,
    })
    .eq("id", assinatura.id);

  if (error) return { success: false, error: error.message };

  const [{ data: profile }, { data: plano }] = await Promise.all([
    supabase.from("profiles").select("nome").eq("user_id", user.id).maybeSingle(),
    supabase.from("planos").select("nome").eq("id", assinatura.plano_id).maybeSingle(),
  ]);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001";

  if (user.email) {
    if (multa > 0 && assinatura.data_fim_fidelidade) {
      await sendEmail({
        to: user.email,
        subject: "Cancelamento com multa — Animado Pets",
        html: emailCancelamentoComMulta({
          nomeCliente: profile?.nome ?? "Cliente",
          nomePlano: plano?.nome ?? "Plano Animado",
          multaValor: multa,
          dataFimFidelidade: assinatura.data_fim_fidelidade,
          appUrl,
        }),
      });
    } else {
      await sendEmail({
        to: user.email,
        subject: "Assinatura cancelada — Animado Pets",
        html: emailCancelamentoSemMulta({
          nomeCliente: profile?.nome ?? "Cliente",
          nomePlano: plano?.nome ?? "Plano Animado",
          appUrl,
        }),
      });
    }
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    acao: motivo ? `assinatura_cancelada:${motivo}` : "assinatura_cancelada",
    tabela: "assinaturas",
    ip: null,
  });

  revalidatePath("/dashboard");
  return { success: true, message: "Assinatura cancelada com sucesso." };
}
