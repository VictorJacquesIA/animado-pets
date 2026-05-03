/**
 * lib/bling/client.ts
 *
 * Wrapper HTTP para a API Bling v3.
 *
 * - Injecta Authorization: Bearer automaticamente via getBlingToken()
 * - Em caso de 401, força renovação do token e tenta novamente (uma vez)
 * - Lança Error descritivo em caso de falha
 */

import { getBlingToken, forceRefreshToken } from "./auth";

const BLING_BASE = "https://www.bling.com.br/Api/v3";

// ---------------------------------------------------------------------------
// Helper interno
// ---------------------------------------------------------------------------

async function doFetch(
  endpoint: string,
  options: RequestInit,
  token: string
): Promise<Response> {
  return fetch(`${BLING_BASE}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

/**
 * Faz uma requisição autenticada à API Bling v3.
 *
 * @param endpoint  Caminho relativo, ex: "/produtos", "/pedidos/123"
 * @param options   Opções nativas do fetch (method, body, etc.)
 * @returns         JSON decodificado como T
 *
 * @example
 * const res = await blingFetch<{ data: { id: number } }>("/pedidos", {
 *   method: "POST",
 *   body: JSON.stringify({ ... }),
 * });
 */
export async function blingFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getBlingToken();
  let res = await doFetch(endpoint, options, token);

  // Retry em 401: token rejeitado pelo Bling (ex: revogado, clock skew)
  if (res.status === 401) {
    const freshToken = await forceRefreshToken();
    res = await doFetch(endpoint, options, freshToken);
  }

  // 204 No Content (ex: DELETE bem-sucedido)
  if (res.status === 204) {
    return {} as T;
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`[bling] ${res.status} ${endpoint}: ${body}`);
  }

  return res.json() as Promise<T>;
}
