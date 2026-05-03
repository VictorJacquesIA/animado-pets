import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";

async function getAdminUser() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return isAdmin ? user : null;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { active } = body as { active?: boolean };
  if (typeof active !== "boolean") {
    return NextResponse.json({ error: "Campo 'active' obrigatório." }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { error } = await supabase
    .from("api_keys")
    .update({ active })
    .eq("id", params.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from("audit_logs").insert({
    user_id: admin.id,
    acao: `admin:toggle_api_key:id=${params.id}:active=${active}`,
    tabela: "api_keys",
    ip: null,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const supabase = createServiceClient();
  const { error } = await supabase
    .from("api_keys")
    .delete()
    .eq("id", params.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from("audit_logs").insert({
    user_id: admin.id,
    acao: `admin:revogar_api_key:id=${params.id}`,
    tabela: "api_keys",
    ip: null,
  });

  return NextResponse.json({ ok: true });
}
