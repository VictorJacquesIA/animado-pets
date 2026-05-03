import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Processa o retorno do OAuth (Google) e do link de recuperação de senha.
 *
 * Supabase redireciona para esta rota com um `code` PKCE após autenticação.
 * Após a troca pelo session token, redireciona o usuário para `next` ou /dashboard.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);

  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";
  // Garante que `next` é relativo (evita open redirect)
  const safeNext = next.startsWith("/") ? next : "/dashboard";

  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  // Erro ou ausência de código → redireciona para login com flag de erro
  return NextResponse.redirect(`${origin}/login?error=auth_callback`);
}
