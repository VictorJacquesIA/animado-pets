import { createServiceClient } from "@/lib/supabase/server";
import { ApiKeysClient } from "@/components/admin/api-keys-client";

export default async function ApiKeysPage() {
  const supabase = createServiceClient();
  const { data: keys } = await supabase
    .from("api_keys")
    .select("id, name, key_prefix, scopes, active, last_used_at, created_at")
    .order("created_at", { ascending: false });

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-dark">API Keys</h1>
        <p className="text-sm text-gray-500 mt-1">
          Gerencie chaves de acesso para integrações externas.
        </p>
      </div>
      <ApiKeysClient keys={keys ?? []} />
    </div>
  );
}
