/**
 * GET /api/bling/callback
 *
 * Callback OAuth2 do Bling ERP.
 *
 * 1. Recebe ?code= e ?state= enviados pelo Bling após o usuário autorizar
 * 2. Troca o code por access_token + refresh_token via POST /oauth/token
 * 3. Salva tokens no banco (bling_tokens)
 * 4. Redireciona para /admin/bling com parâmetro de status
 *
 * URL configurada no Bling:
 *   http://localhost:3001/api/bling/callback  (dev)
 *   https://animadopets.com.br/api/bling/callback  (prod)
 */

import { NextResponse } from "next/server";
import { exchangeCodeForTokens } from "@/lib/bling/auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  // ── Bling retornou erro (usuário negou acesso) ───────────────────────────
  if (error || !code) {
    const msg = errorDescription ?? error ?? "acesso_negado";
    console.warn("[bling-callback] OAuth negado:", msg);
    return NextResponse.redirect(
      new URL(`/admin/bling?erro=${encodeURIComponent(msg)}`, url.origin)
    );
  }

  // ── Troca code por tokens ────────────────────────────────────────────────
  // redirect_uri deve ser IDÊNTICA à cadastrada no app Bling
  const redirectUri = new URL("/api/bling/callback", url.origin).href;

  try {
    await exchangeCodeForTokens(code, redirectUri);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "erro_desconhecido";
    console.error("[bling-callback] Falha ao trocar tokens:", msg);
    return NextResponse.redirect(
      new URL("/admin/bling?erro=token_exchange", url.origin)
    );
  }

  // ── Sucesso ──────────────────────────────────────────────────────────────
  return NextResponse.redirect(
    new URL("/admin/bling?success=conectado", url.origin)
  );
}
