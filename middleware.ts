import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "@/types/database";

// ---------------------------------------------------------------------------
// ROTAS PROTEGIDAS
// ---------------------------------------------------------------------------

/** Requer autenticação (qualquer usuário logado) */
const AUTH_ROUTES = ["/dashboard"];

/** Requer role de admin no JWT (app_metadata.role = "admin") */
const ADMIN_ROUTES = ["/painel"];

/** Rotas de autenticação — redireciona para dashboard se já logado */
const AUTH_REDIRECT_ROUTES = ["/login", "/cadastro", "/recuperar-senha"];

// ---------------------------------------------------------------------------
// MIDDLEWARE PRINCIPAL
// ---------------------------------------------------------------------------

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Propaga os cookies para o request e para a response
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANTE: não execute lógica entre createServerClient e getUser().
  // getUser() também refresca o token de sessão quando necessário.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  const isAdmin =
    (user?.app_metadata as { role?: string } | undefined)?.role === "admin";

  // -------------------------------------------------------------------------
  // 1. Redireciona usuário autenticado para fora das rotas de auth
  //    Admin vai direto para /admin; outros vão para /dashboard
  //    Exceção: /auth/* é usado pelo fluxo OAuth/reset e não deve redirecionar
  // -------------------------------------------------------------------------
  if (
    user &&
    isMatch(pathname, AUTH_REDIRECT_ROUTES) &&
    !pathname.startsWith("/auth/")
  ) {
    const dest = isAdmin ? "/admin" : "/dashboard";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  // -------------------------------------------------------------------------
  // 2. Protege rotas que exigem autenticação
  // -------------------------------------------------------------------------
  if (isMatch(pathname, AUTH_ROUTES) || isMatch(pathname, ADMIN_ROUTES)) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Redireciona contas pendentes para a página de ativação.
    // Admin tem passe livre — sem verificação de conta_status.
    if (
      !isAdmin &&
      isMatch(pathname, AUTH_ROUTES) &&
      !pathname.startsWith("/conta-pendente")
    ) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("conta_status")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profile?.conta_status === "pendente") {
        return NextResponse.redirect(new URL("/conta-pendente", request.url));
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. Protege rotas de admin — verifica role no app_metadata do JWT
  // -------------------------------------------------------------------------
  if (isMatch(pathname, ADMIN_ROUTES)) {
    if (!isAdmin) {
      // Usuário autenticado mas sem permissão → 403 implícito
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // -------------------------------------------------------------------------
  // 4. Passa a requisição adiante com os cookies de sessão atualizados
  // -------------------------------------------------------------------------
  return supabaseResponse;
}

// ---------------------------------------------------------------------------
// HELPER: verifica se o pathname começa com alguma das rotas protegidas
// ---------------------------------------------------------------------------
function isMatch(pathname: string, routes: string[]): boolean {
  return routes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

// ---------------------------------------------------------------------------
// CONFIG: define quais rotas o middleware intercepta
// Exclui _next/static, _next/image, favicon.ico e assets públicos
// ---------------------------------------------------------------------------
export const config = {
  matcher: [
    /*
     * Aplica o middleware em todas as rotas EXCETO:
     * - _next/static (arquivos estáticos)
     * - _next/image  (otimização de imagens)
     * - favicon.ico, sitemap.xml, robots.txt
     * - Arquivos com extensão (imagens, fontes, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|eot)$).*)",
  ],
};
