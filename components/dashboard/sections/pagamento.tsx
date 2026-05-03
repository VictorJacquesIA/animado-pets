import { CreditCard, Smartphone, FileText, CheckCircle2, XCircle, Clock, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AssinaturaRow,
  PlanoRow,
  PagamentoRow,
  StatusPagamentoEnum,
  MetodoPagamentoEnum,
} from "@/types/database";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type StatusConfig = { label: string; className: string; icon: React.ElementType };

const statusPagamentoMap: Record<StatusPagamentoEnum, StatusConfig> = {
  pendente: { label: "Pendente", className: "bg-amber-50 text-amber-700", icon: Clock },
  aprovado: { label: "Aprovado", className: "bg-green/10 text-green", icon: CheckCircle2 },
  recusado: { label: "Recusado", className: "bg-red-50 text-red-600", icon: XCircle },
  reembolsado: { label: "Reembolsado", className: "bg-blue-50 text-blue-600", icon: AlertCircle },
  cancelado: { label: "Cancelado", className: "bg-gray-100 text-gray-500", icon: XCircle },
};

function metodoLabel(metodo: MetodoPagamentoEnum | null): string {
  const map: Record<MetodoPagamentoEnum, string> = {
    cartao_credito: "Cartão de crédito",
    pix: "PIX",
    boleto: "Boleto",
  };
  return metodo ? (map[metodo] ?? metodo) : "—";
}

function metodoIcon(metodo: MetodoPagamentoEnum | null): React.ElementType {
  if (metodo === "pix") return Smartphone;
  if (metodo === "boleto") return FileText;
  return CreditCard;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("pt-BR");
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export function Pagamento({
  assinatura,
  pagamentos,
}: {
  assinatura: (AssinaturaRow & { planos: PlanoRow }) | null;
  pagamentos: PagamentoRow[];
}) {
  // Último pagamento aprovado = método ativo
  const lastApproved = pagamentos.find((p) => p.status === "aprovado");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-dark">Pagamento</h1>
        <p className="text-sm text-dark-mid mt-1">
          Método de pagamento ativo e histórico de cobranças.
        </p>
      </div>

      {/* Card método ativo */}
      <div className="bg-white rounded-2xl border border-dark-mid/10 p-6">
        <h2 className="font-semibold text-dark mb-4">Método ativo</h2>

        {lastApproved ? (
          <div className="flex items-center gap-4 bg-cream rounded-xl p-4">
            {(() => {
              const Icon = metodoIcon(lastApproved.metodo);
              return <Icon className="h-8 w-8 text-dark-mid flex-shrink-0" />;
            })()}
            <div>
              <p className="font-semibold text-dark">
                {metodoLabel(lastApproved.metodo)}
              </p>
              {assinatura?.mp_subscription_id && (
                <p className="text-xs text-dark-mid mt-0.5">
                  Assinatura MP: {assinatura.mp_subscription_id.slice(0, 16)}…
                </p>
              )}
              <p className="text-xs text-green mt-1 font-medium">
                ● Ativo
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-cream rounded-xl p-4 text-sm text-dark-mid">
            Nenhum pagamento aprovado encontrado.
          </div>
        )}

        {assinatura && (
          <p className="text-xs text-dark-mid/60 mt-3">
            Cobrança automática gerenciada pelo Mercado Pago. Para alterar
            o cartão, cancele e faça uma nova assinatura.
          </p>
        )}
      </div>

      {/* Histórico */}
      <div className="bg-white rounded-2xl border border-dark-mid/10 overflow-hidden">
        <div className="px-6 py-4 border-b border-dark-mid/10">
          <h2 className="font-semibold text-dark">Histórico de pagamentos</h2>
        </div>

        {pagamentos.length === 0 ? (
          <div className="p-12 text-center">
            <CreditCard className="h-10 w-10 mx-auto mb-3 text-dark-mid/30" />
            <p className="text-sm text-dark-mid">Nenhum pagamento registrado.</p>
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-cream">
                  <tr>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-dark-mid uppercase tracking-wide">
                      Data
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-dark-mid uppercase tracking-wide">
                      Valor
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-dark-mid uppercase tracking-wide">
                      Método
                    </th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-dark-mid uppercase tracking-wide">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-mid/5">
                  {pagamentos.map((pag) => {
                    const cfg = statusPagamentoMap[pag.status] ?? statusPagamentoMap.pendente;
                    const Icon = cfg.icon;
                    return (
                      <tr key={pag.id} className="hover:bg-cream/50 transition-colors">
                        <td className="px-5 py-3.5 text-dark-mid">{formatDate(pag.created_at)}</td>
                        <td className="px-5 py-3.5 font-semibold text-dark">
                          {formatCurrency(pag.valor)}
                        </td>
                        <td className="px-5 py-3.5 text-dark-mid">{metodoLabel(pag.metodo)}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full",
                              cfg.className
                            )}
                          >
                            <Icon className="h-3 w-3" />
                            {cfg.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile */}
            <div className="md:hidden divide-y divide-dark-mid/5">
              {pagamentos.map((pag) => {
                const cfg = statusPagamentoMap[pag.status] ?? statusPagamentoMap.pendente;
                const Icon = cfg.icon;
                return (
                  <div key={pag.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-dark">{formatCurrency(pag.valor)}</p>
                      <p className="text-xs text-dark-mid mt-0.5">
                        {formatDate(pag.created_at)} · {metodoLabel(pag.metodo)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0",
                        cfg.className
                      )}
                    >
                      <Icon className="h-3 w-3" />
                      {cfg.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
