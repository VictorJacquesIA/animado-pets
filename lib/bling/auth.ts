/**
 * lib/bling/auth.ts
 *
 * Gerenciamento do token OAuth2 do Bling ERP.
 *
 * Fluxo:
 *   1. Admin acessa /admin/bling/conectar e clica "Conectar Bling"
 *   2. Redireciona para Bling OAuth authorize
 *   3. Bling redireciona de volta para /api/bling/callback com ?code=
 *   4. Callback troca code por tokens via POST /oauth/token
 *   5. Tokens salvos com saveBlingTokens() (singleton — id fixo)
 *   6. getBlingToken() retorna o access_token válido, renovando se necessário
 */

import { createServiceClient } from "@/lib/supabase/server";

// ID fixo para singleton (única linha na tabela bling_tokens)
const SINGLETON_ID = "00000000-0000-0000-0000-000000000001";

const BLING_TOKEN_URL = "https://www.bling.com.br/Api/v3/oauth/token";

// ---------------------------------------------------------------------------
// Tipos internos
// ---------------------------------------------------------------------------

type BlingTokenRow = {
  id: string;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  updated_at: string;
};

type BlingTokenResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
};

// ---------------------------------------------------------------------------
// Helpers internos
// ---------------------------------------------------------------------------

function basicCredentials(): string {
  const clientId = process.env.BLING_CLIENT_ID ?? "";
  const clientSecret = process.env.BLING_CLIENT_SECRET ?? "";
  return Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
}

async function loadToken(): Promise<BlingTokenRow | null> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("bling_tokens")
    .select("*")
    .eq("id", SINGLETON_ID)
    .maybeSingle();
  return data as BlingTokenRow | null;
}

async function persistToken(tokens: {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}): Promise<void> {
  const supabase = createServiceClient();
  const expires_at = new Date(
    Date.now() + tokens.expires_in * 1000
  ).toISOString();

  await supabase.from("bling_tokens").upsert({
    id: SINGLETON_ID,
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at,
    updated_at: new Date().toISOString(),
  });
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

/**
 * Retorna um access_token válido.
 * Renova automaticamente se expira em menos de 5 minutos.
 *
 * Lança erro se nenhum token estiver configurado (admin ainda não conectou).
 */
export async function getBlingToken(): Promise<string> {
  const row = await loadToken();
  if (!row) {
    throw new Error(
      "[bling-auth] Token não configurado — acesse /admin/bling/conectar para conectar o Bling."
    );
  }

  const expiresAt = new Date(row.expires_at);
  const threshold = new Date(Date.now() + 5 * 60 * 1000); // 5 min de margem

  if (expiresAt <= threshold) {
    return refreshBlingToken(row.refresh_token);
  }

  return row.access_token;
}

/**
 * Força a renovação do token usando o refresh_token armazenado.
 * Usado pelo cliente HTTP quando recebe 401 inesperado.
 */
export async function forceRefreshToken(): Promise<string> {
  const row = await loadToken();
  if (!row) {
    throw new Error("[bling-auth] Sem token para renovar — reconecte o Bling.");
  }
  return refreshBlingToken(row.refresh_token);
}

/**
 * Renova o access_token usando o refresh_token.
 * Salva os novos tokens no banco após sucesso.
 */
export async function refreshBlingToken(
  refreshToken: string
): Promise<string> {
  const res = await fetch(BLING_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${basicCredentials()}`,
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }).toString(),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => "");
    throw new Error(
      `[bling-auth] Falha ao renovar token: ${res.status} ${err}`
    );
  }

  const json = (await res.json()) as BlingTokenResponse;
  await persistToken(json);
  return json.access_token;
}

/**
 * Troca o authorization code pelo par access_token + refresh_token.
 * Chamado pelo /api/bling/callback após o usuário autorizar no Bling.
 */
export async function exchangeCodeForTokens(
  code: string,
  redirectUri: string
): Promise<void> {
  const res = await fetch(BLING_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${basicCredentials()}`,
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }).toString(),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => "");
    throw new Error(
      `[bling-auth] Falha ao trocar code por token: ${res.status} ${err}`
    );
  }

  const json = (await res.json()) as BlingTokenResponse;
  await persistToken(json);
}

/**
 * Verifica se existe um token configurado e se não está expirado.
 * Usado pelo painel admin para mostrar o status da conexão.
 */
export async function getBlingConnectionStatus(): Promise<{
  connected: boolean;
  expired: boolean;
  updatedAt: string | null;
}> {
  const row = await loadToken();
  if (!row) {
    return { connected: false, expired: false, updatedAt: null };
  }
  const expired = new Date(row.expires_at) <= new Date();
  return { connected: true, expired, updatedAt: row.updated_at };
}
