import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/server";
import { Users, Search, Download, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { StatusAssinaturaEnum, PeriodicidadeEnum } from "@/types/database";

const STATUS_COLORS: Record<StatusAssinaturaEnum, string> = {
  ativo: "bg-green/10 text-green",
  pausado: "bg-amber-50 text-amber-700",
  cancelado: "bg-red-50 text-red-600",
  inadimplente: "bg-orange-50 text-orange-700",
  trial: "bg-blue-50 text-blue-600",
};

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: {
    q?: string;
    status?: string;
    plano?: string;
    periodicidade?: string;
    page?: string;
    aba?: string;
  };
}) {
  const supabase = createServiceClient();
  const aba = searchParams.aba === "pendentes" ? "pendentes" : "assinantes";
  const q = searchParams.q?.trim() ?? "";
  const statusFilter = searchParams.status ?? "";
  const planoFilter = searchParams.plano ?? "";
  const periodicidadeFilter = searchParams.periodicidade ?? "";
  const page = Math.max(1, Number(searchParams.page ?? "1"));
  const pageSize = 50;
  const offset = (page - 1) * pageSize;

  // Conta pendentes para badge
  const { count: pendentesCount } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("conta_status", "pendente");

  // ── ABA PENDENTES ────────────────────────────────────────────────────────
  if (aba === "pendentes") {
    const { data: pendentes } = await supabase
      .from("profiles")
      .select("user_id, nome, cpf, telefone, created_at")
      .eq("conta_status", "pendente")
      .order("created_at", { ascending: false });

    const filtrados = (pendentes ?? []).filter((p) => {
      if (!q) return true;
      const lq = q.toLowerCase();
      return (
        (p.nome?.toLowerCase() ?? "").includes(lq) ||
        (p.cpf ?? "").includes(lq) ||
        (p.telefone ?? "").includes(lq)
      );
    });

    return (
      <div className="max-w-6xl space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-dark">Clientes</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {pendentesCount ?? 0} conta{pendentesCount !== 1 ? "s" : ""} pendente
              {pendentesCount !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <TabBar aba={aba} pendentesCount={pendentesCount ?? 0} searchParams={searchParams} />

        {/* Busca */}
        <form method="get" className="flex gap-3">
          <input type="hidden" name="aba" value="pendentes" />
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Buscar por nome, CPF ou telefone…"
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink/30"
            />
          </div>
          <button type="submit" className="text-sm bg-pink text-white rounded-lg px-4 py-2 hover:bg-pink/90 transition-colors">
            Filtrar
          </button>
        </form>

        {/* Tabela pendentes */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          {filtrados.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              <Clock className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Nenhuma conta pendente.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Nome</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">CPF</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Telefone</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Cadastro</th>
                    <th className="px-5 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtrados.map((p) => (
                    <tr key={p.user_id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-dark">{p.nome ?? "—"}</td>
                      <td className="px-5 py-3.5 text-gray-500 font-mono text-xs">{p.cpf ?? "—"}</td>
                      <td className="px-5 py-3.5 text-gray-500">{p.telefone ?? "—"}</td>
                      <td className="px-5 py-3.5 text-gray-400 text-xs">
                        {new Date(p.created_at).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/admin/clientes/${p.user_id}`}
                          className="text-xs text-pink hover:underline font-medium"
                        >
                          Ver →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── ABA ASSINANTES (padrão) ───────────────────────────────────────────────
  let query = supabase
    .from("assinaturas")
    .select("id, user_id, status, periodicidade, plano_id, data_inicio, valor_por_envio, planos(nome, slug)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (statusFilter) query = query.eq("status", statusFilter as StatusAssinaturaEnum);
  if (periodicidadeFilter) query = query.eq("periodicidade", periodicidadeFilter as PeriodicidadeEnum);
  if (planoFilter) query = query.eq("plano_id", planoFilter);

  const { data: assinaturas, count } = await query;
  const totalPages = Math.ceil((count ?? 0) / pageSize);

  const userIds = (assinaturas ?? []).map((a) => a.user_id);
  const { data: profiles } = userIds.length
    ? await supabase.from("profiles").select("user_id, nome, cpf, telefone").in("user_id", userIds)
    : { data: [] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.user_id, p]));

  const rows = (assinaturas ?? []).filter((a) => {
    if (!q) return true;
    const profile = profileMap.get(a.user_id);
    const nome = profile?.nome?.toLowerCase() ?? "";
    const cpf = profile?.cpf ?? "";
    const telefone = profile?.telefone ?? "";
    const lq = q.toLowerCase();
    return nome.includes(lq) || cpf.includes(lq) || telefone.includes(lq);
  });

  const { data: planos } = await supabase.from("planos").select("id, nome").eq("ativo", true).order("ordem");

  return (
    <div className="max-w-6xl space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-dark">Clientes</h1>
          <p className="text-sm text-gray-500 mt-0.5">{count ?? 0} assinaturas no total</p>
        </div>
        <a
          href="/api/admin/export-clientes"
          className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-dark border border-gray-200 rounded-lg px-3 py-2 transition-colors hover:bg-gray-50"
        >
          <Download className="h-4 w-4" />
          Exportar CSV
        </a>
      </div>

      {/* Tabs */}
      <TabBar aba={aba} pendentesCount={pendentesCount ?? 0} searchParams={searchParams} />

      {/* Filtros */}
      <form method="get" className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Buscar por nome, CPF ou telefone…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink/30"
          />
        </div>
        <select name="status" defaultValue={statusFilter} className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30">
          <option value="">Todos os status</option>
          <option value="ativo">Ativo</option>
          <option value="pausado">Pausado</option>
          <option value="cancelado">Cancelado</option>
          <option value="inadimplente">Inadimplente</option>
          <option value="trial">Trial</option>
        </select>
        <select name="plano" defaultValue={planoFilter} className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30">
          <option value="">Todos os planos</option>
          {(planos ?? []).map((p) => (
            <option key={p.id} value={p.id}>{p.nome}</option>
          ))}
        </select>
        <select name="periodicidade" defaultValue={periodicidadeFilter} className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30">
          <option value="">Todas as periodicidades</option>
          <option value="mensal">Mensal</option>
          <option value="semestral">Semestral</option>
          <option value="anual">Anual</option>
        </select>
        <button type="submit" className="text-sm bg-pink text-white rounded-lg px-4 py-2 hover:bg-pink/90 transition-colors">
          Filtrar
        </button>
      </form>

      {/* Tabela */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Nenhum resultado encontrado.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Cliente</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Plano</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Periodicidade</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Valor/mês</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Desde</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((a) => {
                  const profile = profileMap.get(a.user_id);
                  const plano = a.planos as { nome: string; slug: string } | null;
                  return (
                    <tr key={a.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-dark">{profile?.nome ?? "—"}</p>
                        <p className="text-xs text-gray-400">{profile?.cpf ?? "sem CPF"}</p>
                      </td>
                      <td className="px-5 py-3.5 text-gray-600">{plano?.nome ?? "—"}</td>
                      <td className="px-5 py-3.5 text-gray-600 capitalize">{a.periodicidade}</td>
                      <td className="px-5 py-3.5">
                        <span className={cn("text-xs font-semibold px-2.5 py-1 rounded-full", STATUS_COLORS[a.status])}>
                          {a.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-gray-600">
                        {a.valor_por_envio != null
                          ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(a.valor_por_envio)
                          : "—"}
                      </td>
                      <td className="px-5 py-3.5 text-gray-400 text-xs">
                        {new Date(a.data_inicio).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="px-5 py-3.5">
                        <Link href={`/admin/clientes/${a.user_id}`} className="text-xs text-pink hover:underline font-medium">
                          Ver →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Paginação */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: Math.min(totalPages, 8) }, (_, i) => i + 1).map((p) => (
            <a
              key={p}
              href={`?${new URLSearchParams({ ...searchParams, page: String(p) })}`}
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors",
                p === page ? "bg-pink text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
              )}
            >
              {p}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// TabBar shared component
// ---------------------------------------------------------------------------

function TabBar({
  aba,
  pendentesCount,
  searchParams,
}: {
  aba: string;
  pendentesCount: number;
  searchParams: Record<string, string | undefined>;
}) {
  const baseParams = { ...searchParams };
  delete baseParams.aba;
  delete baseParams.page;

  return (
    <div className="flex gap-1 border-b border-gray-200 pb-0">
      <Link
        href={`/admin/clientes?${new URLSearchParams(baseParams as Record<string, string>)}`}
        className={cn(
          "px-4 py-2 text-sm font-medium rounded-t-lg border border-transparent transition-colors",
          aba === "assinantes"
            ? "bg-white border-gray-200 border-b-white text-dark -mb-px"
            : "text-gray-500 hover:text-dark hover:bg-gray-50"
        )}
      >
        Assinantes
      </Link>
      <Link
        href={`/admin/clientes?${new URLSearchParams({ ...baseParams, aba: "pendentes" } as Record<string, string>)}`}
        className={cn(
          "flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg border border-transparent transition-colors",
          aba === "pendentes"
            ? "bg-white border-gray-200 border-b-white text-dark -mb-px"
            : "text-gray-500 hover:text-dark hover:bg-gray-50"
        )}
      >
        Pendentes
        {pendentesCount > 0 && (
          <span className="bg-amber-100 text-amber-700 text-xs font-bold px-1.5 py-0.5 rounded-full">
            {pendentesCount}
          </span>
        )}
      </Link>
    </div>
  );
}
