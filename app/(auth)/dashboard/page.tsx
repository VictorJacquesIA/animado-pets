import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type {
  AssinaturaRow,
  PlanoRow,
  PetRow,
  ProfileRow,
  EntregaRow,
  PagamentoRow,
  EnderecoRow,
} from "@/types/database";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import type { DashboardData } from "@/components/dashboard/dashboard-shell";

function calcularProximoCiclo(): { ciclo: string; dataEntrega: Date; daysUntil: number } {
  const today = new Date();
  const dia = today.getDate();

  let ano = today.getFullYear();
  let mes = today.getMonth();

  if (dia >= 20) {
    mes++;
    if (mes > 11) {
      mes = 0;
      ano++;
    }
  }

  const ciclo = `${ano}-${String(mes + 1).padStart(2, "0")}-01`;
  const dataEntrega = new Date(ano, mes, 20);
  const daysUntil = Math.ceil(
    (dataEntrega.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  return { ciclo, dataEntrega, daysUntil };
}

function calcularMesesAssinante(dataInicio: string): number {
  const inicio = new Date(dataInicio);
  const hoje = new Date();
  return (
    (hoje.getFullYear() - inicio.getFullYear()) * 12 +
    (hoje.getMonth() - inicio.getMonth())
  );
}

export default async function DashboardPage() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Busca paralela de dados base
  const [profileRes, petsRes, assinaturasRes, entregasRes, planosRes, logoRes, whatsappRes] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
      supabase
        .from("pets")
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("assinaturas")
        .select("*, planos(*)")
        .eq("user_id", user.id)
        .in("status", ["ativo", "pausado", "inadimplente"])
        .order("created_at", { ascending: true }),
      supabase
        .from("entregas")
        .select("*")
        .eq("user_id", user.id)
        .order("ciclo", { ascending: false }),
      supabase.from("planos").select("*").eq("ativo", true).order("ordem"),
      supabase
        .from("conteudo_site")
        .select("valor_imagem_url")
        .eq("chave", "logo_principal")
        .maybeSingle(),
      supabase
        .from("config_integracoes")
        .select("valor")
        .eq("chave", "whatsapp_url")
        .maybeSingle(),
    ]);

  const profile = profileRes.data as ProfileRow | null;
  const pets = (petsRes.data ?? []) as PetRow[];
  const assinaturas = (assinaturasRes.data ?? []) as (AssinaturaRow & { planos: PlanoRow })[];
  const entregas = (entregasRes.data ?? []) as EntregaRow[];
  const planos = (planosRes.data ?? []) as PlanoRow[];
  const logoUrl = logoRes.data?.valor_imagem_url ?? null;
  const whatsappLink = whatsappRes.data?.valor ?? null;

  // Pagamentos: busca para todas as assinaturas ativas
  const assinaturaIds = assinaturas.map((a) => a.id);
  const [pagamentosRes, enderecoRes] = await Promise.all([
    assinaturaIds.length > 0
      ? supabase
          .from("pagamentos")
          .select("*")
          .in("assinatura_id", assinaturaIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    assinaturas[0]?.endereco_id
      ? supabase
          .from("enderecos")
          .select("*")
          .eq("id", assinaturas[0].endereco_id)
          .maybeSingle()
      : supabase
          .from("enderecos")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
  ]);

  const pagamentos = (pagamentosRes.data ?? []) as PagamentoRow[];
  const endereco = enderecoRes.data as EnderecoRow | null;

  // Próxima entrega
  const { ciclo, dataEntrega, daysUntil } = calcularProximoCiclo();
  const dateLabel = dataEntrega.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  // Stats (baseados na assinatura mais antiga/principal)
  const primeiraAssinatura = assinaturas[0] ?? null;
  const totalEntregas = entregas.filter((e) => e.status === "entregue").length;
  const mesesAssinante = primeiraAssinatura
    ? calcularMesesAssinante(primeiraAssinatura.data_inicio)
    : 0;

  const data: DashboardData = {
    user: { id: user.id, email: user.email ?? "" },
    profile,
    pets,
    assinaturas,
    planos,
    entregas,
    pagamentos,
    endereco,
    logoUrl,
    whatsappLink,
    nextDelivery: {
      date: dateLabel,
      daysUntil,
      ciclo,
    },
    stats: {
      totalEntregas,
      mesesAssinante,
    },
  };

  return <DashboardShell data={data} />;
}
