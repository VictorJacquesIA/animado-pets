"use client";

import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/types/database";

/**
 * Cliente Supabase para uso em componentes Client-Side (browser).
 *
 * - Use dentro de "use client" components e hooks.
 * - Cria um cliente singleton por chamada (o SDK gerencia o cache interno).
 *
 * @example
 * const supabase = createClient()
 * const { data } = await supabase.from('planos').select()
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
