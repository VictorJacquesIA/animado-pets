import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";
import { createHash, randomBytes } from "crypto";

async function getAdminUser() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return isAdmin ? user : null;
}

export async function POST(req: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const name = (body.name as string)?.trim();
  const scopes = Array.isArray(body.scopes) ? (body.scopes as string[]) : [];

  if (!name) return NextResponse.json({ error: "Nome é obrigatório." }, { status: 400 });
  if (scopes.length === 0) return NextResponse.json({ error: "Selecione ao menos um escopo." }, { status: 400 });

  // Generate key: ap_live_ + 32 random hex bytes
  const raw = "ap_live_" + randomBytes(32).toString("hex");
  const key_prefix = raw.slice(0, 16); // first 16 chars for display
  const key_hash = createHash("sha256").update(raw).digest("hex");

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("api_keys")
    .insert({
      name,
      key_prefix,
      key_hash,
      scopes,
      active: true,
      created_by: admin.id,
      last_used_at: null,
    })
    .select("id, name, key_prefix, scopes, active, last_used_at, created_at")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from("audit_logs").insert({
    user_id: admin.id,
    acao: `admin:gerar_api_key:name=${name}`,
    tabela: "api_keys",
    ip: null,
  });

  return NextResponse.json({ key: raw, record: data }, { status: 201 });
}
