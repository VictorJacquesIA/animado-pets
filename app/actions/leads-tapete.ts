"use server";

import { createClient } from "@/lib/supabase/server";

export async function cadastrarLeadTapete(
  nome: string,
  email: string
): Promise<{ success: boolean; error?: string }> {
  const n = nome.trim();
  const e = email.trim().toLowerCase();

  if (!n || n.length < 2) {
    return { success: false, error: "Informe seu nome completo." };
  }
  if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
    return { success: false, error: "Informe um e-mail válido." };
  }

  const supabase = createClient();

  const { error } = await supabase
    .from("leads_tapete")
    .insert({ nome: n, email: e });

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        error: "Este e-mail já está na lista de espera. Fique de olho na caixa de entrada! 🐾",
      };
    }
    return {
      success: false,
      error: "Erro ao cadastrar. Tente novamente em instantes.",
    };
  }

  return { success: true };
}
