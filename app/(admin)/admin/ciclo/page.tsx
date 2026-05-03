import { createServiceClient } from "@/lib/supabase/server";
import { Download, Calendar, Package, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReprocessarFalhasForm } from "@/components/admin/reprocessar-falhas-form";

type ListaItem = {
  assinaturaId: string;
  nomeTutor: string; cpf: string; telefone: string;
  nomeCao: string; porteCao: string;
  plano: string; periodicidade: string;
  tipo: "garantido" | "confirmado";
  endereco: { rua: string; numero: string; complemento: string; bairro: string; cidade: string; estado: string; cep: string };
};

type Relatorio = {
  ciclo: string;
  cicloDisplay: string;
  geradoEm: string;
  total: number;
  porPlano: Record<string, number>;
  porPorte: Record<string, number>;
  lista: ListaItem[];
};

function cicloAtual(): string {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-01`;
}

export default async function CicloPage({
  searchParams,
}: {
  searchParams: { ciclo?: string };
}) {
  const supabase = createServiceClient();

  const cicloParam = searchParams.ciclo;
  const cicloDb = cicloParam ? `${cicloParam}-01` : cicloAtual();
  const [ano, mes] = cicloDb.split("-");
  const chave = `ciclo_${ano}_${mes}_lista`;
  const cicloQs = `${ano}-${mes}`;

  const [relatorioRes, falhasRes, historicoRes] = await Promise.all([
    supabase
      .from("conteudo_site")
      .select("valor_texto, updated_at")
      .eq("chave", chave)
      .maybeSingle(),
    supabase
      .from("entregas")
      .select("*", { count: "exact", head: true })
      .eq("ciclo", cicloDb)
      .eq("status", "erro_bling"),
    supabase
      .from("conteudo_site")
      .select("chave, updated_at")
      .like("chave", "ciclo_%_lista")
      .order("updated_at", { ascending: false })
      .limit(12),
  ]);

  let relatorio: Relatorio | null = null;
  try {
    if (relatorioRes.data?.valor_texto) {
      relatorio = JSON.parse(relatorioRes.data.valor_texto);
    }
  } catch { /* ignore */ }

  const falhasCount = falhasRes.count ?? 0;
  const historico = historicoRes.data ?? [];

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-dark">Ciclo de entregas</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Relatório por assinatura/pet — ciclo {cicloDb.slice(0, 7)}-20
          </p>
        </div>
        <div className="flex items-center gap-2">
          {falhasCount > 0 && (
            <span className="text-xs font-semibold bg-red-50 text-red-600 px-2.5 py-1 rounded-full">
              {falhasCount} falha{falhasCount !== 1 ? "s" : ""} Bling
            </span>
          )}
          <a
            href={`/api/admin/export-ciclo?ciclo=${cicloQs}`}
            className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-dark border border-gray-200 rounded-lg px-3 py-2 transition-colors hover:bg-gray-50"
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </a>
        </div>
      </div>

      {/* Seletor de ciclos histórico */}
      {historico.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {historico.map((h) => {
            const raw = h.chave.replace("ciclo_", "").replace("_lista", "");
            const parts = raw.split("_");
            const hCiclo = parts.join("-");
            const ativo = hCiclo === cicloQs;
            return (
              <a
                key={h.chave}
                href={`/admin/ciclo?ciclo=${hCiclo}`}
                className={cn(
                  "text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors",
                  ativo
                    ? "bg-dark text-white border-dark"
                    : "border-gray-200 text-gray-600 hover:bg-gray-50"
                )}
              >
                {hCiclo}-20
              </a>
            );
          })}
        </div>
      )}

      {!relatorio ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center text-gray-400">
          <Calendar className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Relatório não gerado ainda para este ciclo.</p>
          <p className="text-xs mt-1">O cron do dia 10 gera automaticamente às 08h Brasília.</p>
        </div>
      ) : (
        <>
          {/* Totais */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-gray-200 p-4">
              <p className="text-xs text-gray-500 mb-1">Total entregas</p>
              <p className="text-3xl font-bold text-dark">{relatorio.total}</p>
            </div>
            {Object.entries(relatorio.porPorte).map(([porte, qtd]) => (
              <div key={porte} className="bg-white rounded-2xl border border-gray-200 p-4">
                <p className="text-xs text-gray-500 mb-1 capitalize">{porte}</p>
                <p className="text-3xl font-bold text-dark">{qtd}</p>
              </div>
            ))}
            {falhasCount > 0 && (
              <div className="bg-red-50 rounded-2xl border border-red-100 p-4">
                <p className="text-xs text-red-500 mb-1">Falhas Bling</p>
                <p className="text-3xl font-bold text-red-600">{falhasCount}</p>
              </div>
            )}
          </div>

          {/* Por plano */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <h2 className="font-semibold text-dark mb-3">Por plano</h2>
            <div className="flex flex-wrap gap-3">
              {Object.entries(relatorio.porPlano).map(([plano, qtd]) => (
                <div key={plano} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2">
                  <Package className="h-4 w-4 text-pink" />
                  <span className="text-sm font-medium text-dark">{plano}</span>
                  <span className="text-sm text-gray-500">{qtd}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Reprocessar falhas */}
          {falhasCount > 0 && <ReprocessarFalhasForm falhasCount={falhasCount} />}

          {/* Gerado em */}
          <p className="text-xs text-gray-400">
            Relatório gerado em: {new Date(relatorio.geradoEm).toLocaleString("pt-BR")}
          </p>

          {/* Tabela */}
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
              <Users className="h-4 w-4 text-gray-400" />
              <h2 className="font-semibold text-dark">Lista ({relatorio.lista.length})</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left px-4 py-2.5 text-gray-500 font-semibold uppercase tracking-wide">Tutor / Pet</th>
                    <th className="text-left px-4 py-2.5 text-gray-500 font-semibold uppercase tracking-wide">Plano</th>
                    <th className="text-left px-4 py-2.5 text-gray-500 font-semibold uppercase tracking-wide">Cidade/UF</th>
                    <th className="text-left px-4 py-2.5 text-gray-500 font-semibold uppercase tracking-wide">Tipo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {relatorio.lista.map((item) => (
                    <tr key={item.assinaturaId} className="hover:bg-gray-50">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-dark">{item.nomeTutor || "—"}</p>
                        <p className="text-gray-400">{item.nomeCao || "—"} · {item.porteCao || "—"}</p>
                        <p className="text-gray-400">{item.telefone || "—"}</p>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-dark">{item.plano || "—"}</p>
                        <p className="text-gray-400 capitalize">{item.periodicidade}</p>
                      </td>
                      <td className="px-4 py-2.5 text-gray-500">
                        {item.endereco.cidade || "—"}/{item.endereco.estado || "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={cn(
                          "font-semibold px-2 py-0.5 rounded-full",
                          item.tipo === "garantido"
                            ? "bg-blue-50 text-blue-600"
                            : "bg-green/10 text-green"
                        )}>
                          {item.tipo}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
