"use server";

import { headers } from "next/headers";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { createClient, createServiceClient } from "@/lib/supabase/server";

// ---------------------------------------------------------------------------
// Tipos de retorno
// ---------------------------------------------------------------------------

export type AuthResult =
  | { success: true }
  | { success: false; error: string };

// ---------------------------------------------------------------------------
// Rate limiter — criado uma vez por cold start, graceful quando não configurado
// ---------------------------------------------------------------------------

let _ratelimit: Ratelimit | null | undefined; // undefined = ainda não inicializado

function getRatelimit(): Ratelimit | null {
  if (_ratelimit !== undefined) return _ratelimit;

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    _ratelimit = null;
    return null;
  }

  _ratelimit = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(5, "15 m"),
    prefix: "animado:login",
  });
  return _ratelimit;
}

// ---------------------------------------------------------------------------
// Helper: obtém o IP do visitante
// ---------------------------------------------------------------------------

function getClientIp(): string {
  const h = headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "anonymous"
  );
}

// ---------------------------------------------------------------------------
// Helper: verifica se e-mail está cadastrado (usa admin listUsers com paginação)
// Para apps com muitos usuários, substitua por uma SQL function SECURITY DEFINER.
// ---------------------------------------------------------------------------

async function checkEmailExists(email: string): Promise<boolean> {
  try {
    const serviceClient = createServiceClient();
    const emailLower = email.toLowerCase();
    let page = 1;

    // Varre até 1 000 usuários (20 páginas × 50)
    while (page <= 20) {
      const { data } = await serviceClient.auth.admin.listUsers({
        page,
        perPage: 50,
      });
      const users = data?.users ?? [];
      if (users.some((u) => u.email?.toLowerCase() === emailLower)) return true;
      if (users.length < 50) return false;
      page++;
    }
    return false;
  } catch {
    return false; // fail-open: não bloqueia login em caso de erro
  }
}

// ---------------------------------------------------------------------------
// Action: loginAction
// ---------------------------------------------------------------------------

export async function loginAction(
  email: string,
  password: string
): Promise<AuthResult> {
  const ip = getClientIp();
  const limiter = getRatelimit();

  if (limiter) {
    const { success, reset } = await limiter.limit(ip);
    if (!success) {
      const minutesLeft = Math.max(1, Math.ceil((reset - Date.now()) / 60_000));
      return {
        success: false,
        error: `Muitas tentativas. Tente novamente em ${minutesLeft} minuto${minutesLeft !== 1 ? "s" : ""}.`,
      };
    }
  }

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (!error) return { success: true };

  // Diferencia "e-mail não encontrado" de "senha incorreta"
  if (
    error.message.toLowerCase().includes("invalid login credentials") ||
    error.message.toLowerCase().includes("invalid_credentials")
  ) {
    const exists = await checkEmailExists(email);
    if (!exists) {
      return {
        success: false,
        error: "E-mail não encontrado. Verifique o endereço ou crie uma conta.",
      };
    }
    return {
      success: false,
      error: "Senha incorreta. Tente novamente ou recupere sua senha.",
    };
  }

  if (error.message.toLowerCase().includes("email not confirmed")) {
    return {
      success: false,
      error: "E-mail ainda não confirmado. Verifique sua caixa de entrada.",
    };
  }

  console.error("[loginAction] Supabase error:", error.message, error.status);
  return { success: false, error: "Erro ao entrar. Tente novamente." };
}

// ---------------------------------------------------------------------------
// Action: registerAction
// ---------------------------------------------------------------------------

export async function registerAction(
  nome: string,
  email: string,
  password: string
): Promise<AuthResult> {
  const ip = getClientIp();
  const limiter = getRatelimit();

  if (limiter) {
    const { success, reset } = await limiter.limit(`register:${ip}`);
    if (!success) {
      const minutesLeft = Math.max(1, Math.ceil((reset - Date.now()) / 60_000));
      return {
        success: false,
        error: `Muitas tentativas. Tente novamente em ${minutesLeft} minuto${minutesLeft !== 1 ? "s" : ""}.`,
      };
    }
  }

  const supabase = createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name: nome }, // disponível em user_metadata para o trigger
    },
  });

  if (!error) return { success: true };

  if (
    error.message.toLowerCase().includes("user already registered") ||
    error.message.toLowerCase().includes("email already registered")
  ) {
    return {
      success: false,
      error: "Este e-mail já está cadastrado. Faça login ou recupere sua senha.",
    };
  }

  return { success: false, error: "Erro ao criar conta. Tente novamente." };
}

// ---------------------------------------------------------------------------
// Action: recuperarSenhaAction
// ---------------------------------------------------------------------------

export async function recuperarSenhaAction(email: string): Promise<AuthResult> {
  const supabase = createClient();
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appUrl}/auth/callback?next=/auth/reset`,
  });

  if (error) {
    return { success: false, error: "Erro ao enviar e-mail. Tente novamente." };
  }

  return { success: true };
}

// ---------------------------------------------------------------------------
// Action: resetSenhaAction
// ---------------------------------------------------------------------------

export async function resetSenhaAction(password: string): Promise<AuthResult> {
  const supabase = createClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return {
      success: false,
      error: "Não foi possível atualizar a senha. O link pode ter expirado.",
    };
  }

  return { success: true };
}
