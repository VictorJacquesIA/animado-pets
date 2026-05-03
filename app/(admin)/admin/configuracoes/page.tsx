import { createServiceClient } from "@/lib/supabase/server";
import { ConfiguracoesClient } from "@/components/admin/configuracoes-client";

export default async function ConfiguracoesPage({
  searchParams,
}: {
  searchParams: { success?: string; erro?: string };
}) {
  const supabase = createServiceClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001";

  const [configResult, tokenResult, planosResult] = await Promise.all([
    supabase.from("config_integracoes").select("chave, valor"),
    supabase
      .from("bling_tokens")
      .select("expires_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("planos")
      .select("id, nome, bling_produto_id")
      .eq("tipo", "box")
      .eq("ativo", true)
      .order("ordem"),
  ]);

  const configMap = new Map<string, string>(
    (configResult.data ?? [])
      .filter((r) => r.valor != null)
      .map((r) => [r.chave, r.valor as string])
  );

  const tokenRow = tokenResult.data;
  const blingConectado = !!tokenRow;
  const blingExpirado = tokenRow ? new Date(tokenRow.expires_at) <= new Date() : false;
  const blingUltimoToken = tokenRow?.updated_at ?? null;
  const blingPlanos = (planosResult.data ?? []).map((p) => ({
    id: p.id,
    nome: p.nome,
    bling_produto_id: p.bling_produto_id,
  }));

  return (
    <ConfiguracoesClient
      configMap={configMap}
      appUrl={appUrl}
      blingConectado={blingConectado}
      blingExpirado={blingExpirado}
      blingUltimoToken={blingUltimoToken}
      blingPlanos={blingPlanos}
      blingSearchParams={searchParams}
      blingClientIdConfigurado={!!process.env.BLING_CLIENT_ID}
      blingWebhookConfigurado={!!process.env.BLING_WEBHOOK_SECRET}
    />
  );
}
