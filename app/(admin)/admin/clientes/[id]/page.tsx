import Link from "next/link";
import { notFound } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { ArrowLeft } from "lucide-react";
import { ClienteAcoes } from "@/components/admin/cliente-acoes";
import { cn } from "@/lib/utils";
import type { StatusEntregaEnum, StatusPagamentoEnum } from "@/types/database";

function formatDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("pt-BR");
}
function formatCurrency(v: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
}

const STATUS_ENTREGA_COLORS: Record<StatusEntregaEnum, string> = {
  aguardando_pagamento: "bg-gray-100 text-gray-500",
  pagamento_confirmado: "bg-blue-50 text-blue-600",
  separando: "bg-amber-50 text-amber-700",
  enviado: "bg-blue-100 text-blue-700",
  entregue: "bg-green/10 text-green",
  devolvido: "bg-red-50 text-red-600",
  erro_bling: "bg-red-50 text-red-600",
};

const STATUS_PAG_COLORS: Record<StatusPagamentoEnum, string> = {
  pendente: "bg-amber-50 text-amber-700",
  aprovado: "bg-green/10 text-green",
  recusado: "bg-red-50 text-red-600",
  reembolsado: "bg-blue-50 text-blue-600",
  cancelado: "bg-gray-100 text-gray-500",
};

export default async function ClienteDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const userId = params.id;
  const supabase = createServiceClient();

  const [profileRes, petRes, assinaturaRes, entregasRes, pagamentosRes, enderecoRes, planosRes, authUserRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("pets").select("*").eq("owner_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("assinaturas").select("*, planos(nome)").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("entregas").select("*").eq("user_id", userId).order("ciclo", { ascending: false }),
    supabase.from("pagamentos").select("*").eq("assinatura_id", "00000000-0000-0000-0000-000000000000").limit(0), // placeholder — will be replaced
    supabase.from("enderecos").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("planos").select("id, nome").eq("ativo", true).order("ordem"),
    supabase.auth.admin.getUserById(userId),
  ]);

  const profile = profileRes.data;
  if (!profile) notFound();

  const pet = petRes.data;
  const assinatura = assinaturaRes.data as (typeof assinaturaRes.data & { planos: { nome: string } | null }) | null;
  const entregas = entregasRes.data ?? [];
  const endereco = enderecoRes.data;
  const planos = planosRes.data ?? [];
  const userEmail = authUserRes.data?.user?.email ?? "";

  // Fetch pagamentos using real assinatura id
  const pagamentos = assinatura
    ? (await supabase.from("pagamentos").select("*").eq("assinatura_id", assinatura.id).order("created_at", { ascending: false })).data ?? []
    : [];

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/admin/clientes"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-dark mb-4 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Clientes
        </Link>
        <h1 className="text-2xl font-semibold text-dark">{profile.nome}</h1>
        <p className="text-sm text-gray-500">{profile.cpf ?? "sem CPF"} · {profile.telefone ?? "sem telefone"}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Assinatura */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <h2 className="font-semibold text-dark mb-4">Assinatura</h2>
            {assinatura ? (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Plano</span>
                  <span className="font-medium">{assinatura.planos?.nome ?? "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Status</span>
                  <span className="font-medium capitalize">{assinatura.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Periodicidade</span>
                  <span className="font-medium capitalize">{assinatura.periodicidade}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Valor/mês</span>
                  <span className="font-medium">
                    {assinatura.valor_por_envio != null ? formatCurrency(assinatura.valor_por_envio) : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Início</span>
                  <span className="font-medium">{formatDate(assinatura.data_inicio)}</span>
                </div>
                {assinatura.data_fim_fidelidade && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Fidelidade até</span>
                    <span className="font-medium">{formatDate(assinatura.data_fim_fidelidade)}</span>
                  </div>
                )}
                {assinatura.multa_cancelamento != null && (
                  <div className="flex justify-between text-red-600">
                    <span>Multa aplicada</span>
                    <span className="font-semibold">{formatCurrency(assinatura.multa_cancelamento)}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-400">Sem assinatura ativa.</p>
            )}
          </div>

          {/* Entregas */}
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-dark">Entregas ({entregas.length})</h2>
            </div>
            {entregas.length === 0 ? (
              <p className="px-5 py-4 text-sm text-gray-400">Nenhuma entrega.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left px-4 py-2 text-gray-500 font-semibold uppercase tracking-wide">Ciclo</th>
                      <th className="text-left px-4 py-2 text-gray-500 font-semibold uppercase tracking-wide">Status</th>
                      <th className="text-left px-4 py-2 text-gray-500 font-semibold uppercase tracking-wide">Rastreio</th>
                      <th className="text-left px-4 py-2 text-gray-500 font-semibold uppercase tracking-wide">Entregue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {entregas.map((e) => (
                      <tr key={e.id}>
                        <td className="px-4 py-2.5 font-medium text-dark">{e.ciclo.slice(0, 7)}</td>
                        <td className="px-4 py-2.5">
                          <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full", STATUS_ENTREGA_COLORS[e.status])}>
                            {e.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-gray-500">{e.codigo_rastreio ?? "—"}</td>
                        <td className="px-4 py-2.5 text-gray-400">{formatDate(e.data_entregue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pagamentos */}
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-dark">Pagamentos ({pagamentos.length})</h2>
            </div>
            {pagamentos.length === 0 ? (
              <p className="px-5 py-4 text-sm text-gray-400">Nenhum pagamento.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left px-4 py-2 text-gray-500 font-semibold uppercase tracking-wide">Data</th>
                      <th className="text-left px-4 py-2 text-gray-500 font-semibold uppercase tracking-wide">Valor</th>
                      <th className="text-left px-4 py-2 text-gray-500 font-semibold uppercase tracking-wide">Método</th>
                      <th className="text-left px-4 py-2 text-gray-500 font-semibold uppercase tracking-wide">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {pagamentos.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-2.5 text-gray-500">{formatDate(p.created_at)}</td>
                        <td className="px-4 py-2.5 font-semibold text-dark">{formatCurrency(p.valor)}</td>
                        <td className="px-4 py-2.5 text-gray-500 capitalize">{p.metodo ?? "—"}</td>
                        <td className="px-4 py-2.5">
                          <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full", STATUS_PAG_COLORS[p.status])}>
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right column — info + actions */}
        <div className="space-y-5">
          {/* Pet */}
          {pet && (
            <div className="bg-white rounded-2xl border border-gray-200 p-5 text-sm space-y-2">
              <h2 className="font-semibold text-dark mb-3">Pet</h2>
              <div className="flex justify-between"><span className="text-gray-500">Nome</span><span>{pet.nome}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Raça</span><span>{pet.raca ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Porte</span><span className="capitalize">{pet.porte}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Gênero</span><span className="capitalize">{pet.genero}</span></div>
              {pet.peso && <div className="flex justify-between"><span className="text-gray-500">Peso</span><span>{pet.peso} kg</span></div>}
            </div>
          )}

          {/* Endereço */}
          {endereco && (
            <div className="bg-white rounded-2xl border border-gray-200 p-5 text-sm space-y-1">
              <h2 className="font-semibold text-dark mb-3">Endereço</h2>
              <p>{endereco.rua}, {endereco.numero}{endereco.complemento ? ` — ${endereco.complemento}` : ""}</p>
              <p className="text-gray-500">{endereco.bairro}, {endereco.cidade} - {endereco.estado}</p>
              <p className="text-gray-500">CEP {endereco.cep}</p>
            </div>
          )}

          {/* Actions */}
          {assinatura && (
            <ClienteAcoes
              userId={userId}
              assinaturaId={assinatura.id}
              status={assinatura.status}
              planos={planos}
              valorAtual={assinatura.valor_por_envio}
              email={userEmail}
              contaStatus={profile.conta_status}
              nome={profile.nome}
              cpf={profile.cpf}
              telefone={profile.telefone}
            />
          )}
        </div>
      </div>
    </div>
  );
}
