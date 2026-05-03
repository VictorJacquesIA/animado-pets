import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "@/types/database";

/**
 * Cliente Supabase para uso em Server Components, Route Handlers e Server Actions.
 *
 * - Lê/escreve cookies de sessão via `next/headers`.
 * - Nunca use em Client Components — use `lib/supabase/client.ts` para isso.
 *
 * @example
 * // Server Component
 * const supabase = createClient()
 * const { data: { user } } = await supabase.auth.getUser()
 *
 * // Route Handler
 * export async function GET() {
 *   const supabase = createClient()
 *   const { data } = await supabase.from('planos').select()
 *   return Response.json(data)
 * }
 */
export function createClient() {
  const cookieStore = cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component não pode setar cookies — o middleware
            // é responsável por renovar a sessão nesses casos.
          }
        },
      },
    }
  );
}

/**
 * Cliente Supabase com a service role key — bypassa RLS completamente.
 *
 * ⚠️  Use APENAS em:
 *   - Webhooks de pagamento
 *   - Cron jobs / background jobs
 *   - Route Handlers que precisam de acesso irrestrito
 *
 * NUNCA exponha a service role key ao browser.
 */
export function createServiceClient() {
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return [];
        },
        setAll() {
          // Service role não precisa gerenciar cookies de sessão
        },
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
