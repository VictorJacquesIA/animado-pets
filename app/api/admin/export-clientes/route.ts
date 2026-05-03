import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";

async function isAdmin(): Promise<boolean> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase.rpc("is_admin");
  return !!data;
}

function esc(v: string | null | undefined): string {
  if (v == null) return "";
  // Escape double-quotes by doubling them, wrap in quotes if contains comma/newline/quote
  const s = String(v);
  if (s.includes('"') || s.includes(",") || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const supabase = createServiceClient();

  // Fetch all assinaturas with plano info
  const { data: assinaturas } = await supabase
    .from("assinaturas")
    .select("id, user_id, status, periodicidade, data_inicio, valor_por_envio, planos(nome)")
    .order("created_at", { ascending: false });

  if (!assinaturas?.length) {
    const csv = "nome,cpf,telefone,email,plano,status,periodicidade,valor_por_envio,data_inicio\r\n";
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="clientes.csv"',
      },
    });
  }

  // Fetch profiles for all user_ids
  const userIds = assinaturas.map((a) => a.user_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("user_id, nome, cpf, telefone")
    .in("user_id", userIds);

  const profileMap = new Map((profiles ?? []).map((p) => [p.user_id, p]));

  // Fetch auth emails via service client (admin API)
  // We can't easily get emails from auth.users via PostgREST, so we leave email empty
  // unless the project exposes it via a view or function.

  const header = "nome,cpf,telefone,plano,status,periodicidade,valor_por_envio,data_inicio\r\n";

  const rows = assinaturas.map((a) => {
    const profile = profileMap.get(a.user_id);
    const plano = a.planos as { nome: string } | null;
    const valorFormatado = a.valor_por_envio != null
      ? a.valor_por_envio.toFixed(2).replace(".", ",")
      : "";
    const dataInicio = a.data_inicio ? a.data_inicio.slice(0, 10) : "";

    return [
      esc(profile?.nome),
      esc(profile?.cpf),
      esc(profile?.telefone),
      esc(plano?.nome),
      esc(a.status),
      esc(a.periodicidade),
      valorFormatado,
      dataInicio,
    ].join(",");
  });

  const csv = "\uFEFF" + header + rows.join("\r\n"); // BOM for Excel UTF-8

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="clientes.csv"',
    },
  });
}
