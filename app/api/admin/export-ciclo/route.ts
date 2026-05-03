/**
 * GET /api/admin/export-ciclo?ciclo=2025-07
 *
 * Exporta CSV do relatório do ciclo informado (ou mês atual).
 * Requer sessão admin ativa.
 */

import { createClient, createServiceClient } from "@/lib/supabase/server";

function escapeCsv(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export async function GET(request: Request) {
  // Auth check
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return new Response("Forbidden", { status: 403 });

  const url = new URL(request.url);
  const cicloParam = url.searchParams.get("ciclo"); // "2025-07"

  const hoje = new Date();
  const cicloDb = cicloParam
    ? `${cicloParam}-01`
    : `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-01`;

  const [ano, mes] = cicloDb.split("-");
  const chave = `ciclo_${ano}_${mes}_lista`;

  const serviceClient = createServiceClient();
  const { data: row } = await serviceClient
    .from("conteudo_site")
    .select("valor_texto")
    .eq("chave", chave)
    .maybeSingle();

  if (!row?.valor_texto) {
    return new Response("Relatório não encontrado para este ciclo.", { status: 404 });
  }

  let relatorio: { lista: Record<string, unknown>[] };
  try {
    relatorio = JSON.parse(row.valor_texto);
  } catch {
    return new Response("Relatório inválido.", { status: 500 });
  }

  const header = "nome_tutor,cpf,telefone,nome_cao,porte_cao,plano,periodicidade,tipo,rua,numero,complemento,bairro,cidade,estado,cep";

  type ListaItem = {
    nomeTutor?: string; cpf?: string; telefone?: string;
    nomeCao?: string; porteCao?: string;
    plano?: string; periodicidade?: string; tipo?: string;
    endereco?: { rua?: string; numero?: string; complemento?: string; bairro?: string; cidade?: string; estado?: string; cep?: string };
  };

  const rows = (relatorio.lista as ListaItem[]).map((item) =>
    [
      item.nomeTutor ?? "", item.cpf ?? "", item.telefone ?? "",
      item.nomeCao ?? "", item.porteCao ?? "",
      item.plano ?? "", item.periodicidade ?? "", item.tipo ?? "",
      item.endereco?.rua ?? "", item.endereco?.numero ?? "", item.endereco?.complemento ?? "",
      item.endereco?.bairro ?? "", item.endereco?.cidade ?? "", item.endereco?.estado ?? "", item.endereco?.cep ?? "",
    ]
      .map(escapeCsv)
      .join(",")
  );

  const csv = [header, ...rows].join("\n");
  const filename = `lista_ciclo_${ano}_${mes}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
