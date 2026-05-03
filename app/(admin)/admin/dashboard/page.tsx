import { createServiceClient } from "@/lib/supabase/server";
import {
  TrendingUp,
  Users,
  Package,
  AlertTriangle,
  UserPlus,
  Calendar,
  MessageSquare,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatCurrency(v: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
}

function calcularProximoCiclo(): string {
  const today = new Date();
  let ano = today.getFullYear();
  let mes = today.getMonth();
  if (today.getDate() >= 20) {
    mes++;
    if (mes > 11) { mes = 0; ano++; }
  }
  return `${ano}-${String(mes + 1).padStart(2, "0")}-01`;
}

// ---------------------------------------------------------------------------
// Stat card component
// ---------------------------------------------------------------------------

function StatCard({
  title,
  value,
  sub,
  icon: Icon,
  accent,
}: {
  title: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  accent?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
            {title}
          </p>
          <p className={`text-3xl font-bold ${accent ?? "text-dark"}`}>{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
        </div>
        <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center">
          <Icon className="h-5 w-5 text-gray-400" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function AdminDashboardPage() {
  const supabase = createServiceClient();

  const hoje = new Date();
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString();
  const trintaDiasAtras = new Date(hoje.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const proximoCiclo = calcularProximoCiclo();

  // Busca paralela
  const [
    assinaturasRes,
    novosRes,
    canceladosMesRes,
    entregasProximoCicloRes,
    leadsRes,
  ] = await Promise.all([
    supabase
      .from("assinaturas")
      .select("status, valor_por_envio"),
    supabase
      .from("assinaturas")
      .select("id")
      .gte("data_inicio", trintaDiasAtras),
    supabase
      .from("assinaturas")
      .select("id")
      .eq("status", "cancelado")
      .gte("created_at", inicioMes),
    supabase
      .from("entregas")
      .select("id")
      .eq("ciclo", proximoCiclo),
    supabase
      .from("leads_tapete")
      .select("id"),
  ]);

  const assinaturas = assinaturasRes.data ?? [];

  // MRR = soma de valor_por_envio das assinaturas ativas
  const mrr = assinaturas
    .filter((a) => a.status === "ativo")
    .reduce((sum, a) => sum + (a.valor_por_envio ?? 0), 0);

  // Contagem por status
  const porStatus = assinaturas.reduce(
    (acc, a) => {
      acc[a.status as string] = (acc[a.status as string] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const totalAtivos = porStatus["ativo"] ?? 0;
  const totalPausados = porStatus["pausado"] ?? 0;
  const totalCancelados = porStatus["cancelado"] ?? 0;
  const totalInadimplentes = porStatus["inadimplente"] ?? 0;
  const totalAssinantes = assinaturas.length;

  // Novos últimos 30 dias
  const novos = (novosRes.data ?? []).length;

  // Churn rate mês atual (aproximado)
  const canceladosMes = (canceladosMesRes.data ?? []).length;
  const churnRate =
    totalAtivos + canceladosMes > 0
      ? ((canceladosMes / (totalAtivos + canceladosMes)) * 100).toFixed(1)
      : "0.0";

  // Entregas no próximo ciclo
  const entregasProxCiclo = (entregasProximoCicloRes.data ?? []).length;

  // Leads tapete
  const leads = (leadsRes.data ?? []).length;

  const cicloLabel = new Date(proximoCiclo + "T12:00:00Z").toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-dark">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">
          Visão geral do negócio em tempo real.
        </p>
      </div>

      {/* KPI principal */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          title="MRR"
          value={formatCurrency(mrr)}
          sub="Receita recorrente mensal (assinantes ativos)"
          icon={TrendingUp}
          accent="text-pink"
        />
        <StatCard
          title="Total assinantes"
          value={totalAssinantes}
          sub={`${totalAtivos} ativos · ${totalPausados} pausados`}
          icon={Users}
        />
        <StatCard
          title="Inadimplentes"
          value={totalInadimplentes}
          sub={`${totalCancelados} cancelados`}
          icon={AlertTriangle}
          accent={totalInadimplentes > 0 ? "text-red-500" : "text-dark"}
        />
        <StatCard
          title="Churn rate (mês)"
          value={`${churnRate}%`}
          sub={`${canceladosMes} cancelamentos este mês`}
          icon={TrendingUp}
          accent={Number(churnRate) > 5 ? "text-red-500" : "text-dark"}
        />
        <StatCard
          title="Novos (30 dias)"
          value={novos}
          sub="Novas assinaturas nos últimos 30 dias"
          icon={UserPlus}
          accent="text-green"
        />
        <StatCard
          title={`Entregas — ${cicloLabel}`}
          value={entregasProxCiclo}
          sub={`Box no próximo ciclo (dia 20)`}
          icon={Package}
        />
      </div>

      {/* Status breakdown */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <h2 className="font-semibold text-dark mb-4">Assinantes por status</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Ativos", value: totalAtivos, color: "bg-green/10 text-green" },
            { label: "Pausados", value: totalPausados, color: "bg-amber-50 text-amber-700" },
            { label: "Cancelados", value: totalCancelados, color: "bg-red-50 text-red-600" },
            { label: "Inadimplentes", value: totalInadimplentes, color: "bg-orange-50 text-orange-600" },
          ].map(({ label, value, color }) => (
            <div key={label} className={`rounded-xl p-4 text-center ${color}`}>
              <p className="text-3xl font-bold">{value}</p>
              <p className="text-xs font-medium mt-1">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Leads tapete */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <div className="flex items-center gap-3">
          <MessageSquare className="h-5 w-5 text-gray-400" />
          <div>
            <p className="font-semibold text-dark">Leads tapete</p>
            <p className="text-sm text-gray-500">
              <strong className="text-dark text-lg">{leads}</strong> e-mails cadastrados na lista de espera dos tapetes
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
