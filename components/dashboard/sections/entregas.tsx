import { Package, Truck, CheckCircle2, Clock, AlertCircle, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EntregaRow, AssinaturaRow, PlanoRow, StatusEntregaEnum } from "@/types/database";

type StatusConfig = { label: string; className: string; icon: React.ElementType };

const statusMap: Record<StatusEntregaEnum, StatusConfig> = {
  aguardando_pagamento: { label: "Aguardando", className: "bg-gray-100 text-gray-500", icon: Clock },
  pagamento_confirmado: { label: "Confirmado", className: "bg-blue-50 text-blue-600", icon: CheckCircle2 },
  separando: { label: "Separando", className: "bg-amber-50 text-amber-700", icon: Package },
  enviado: { label: "Enviado", className: "bg-blue-100 text-blue-700", icon: Truck },
  entregue: { label: "Entregue", className: "bg-green/10 text-green", icon: CheckCircle2 },
  devolvido: { label: "Devolvido", className: "bg-red-50 text-red-600", icon: AlertCircle },
  erro_bling: { label: "Erro", className: "bg-red-50 text-red-600", icon: AlertCircle },
};

// Progress bar stages (ordered)
const STAGES: StatusEntregaEnum[] = [
  "pagamento_confirmado",
  "separando",
  "enviado",
  "entregue",
];

function stageIndex(status: StatusEntregaEnum): number {
  const idx = STAGES.indexOf(status);
  return idx === -1 ? -1 : idx;
}

function formatCiclo(ciclo: string): string {
  const [ano, mes] = ciclo.split("-");
  const meses = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez",
  ];
  return `${meses[Number(mes) - 1]}/${ano}`;
}

function formatDate(date: string | null): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("pt-BR");
}

// ---------------------------------------------------------------------------
// Progress bar sub-component
// ---------------------------------------------------------------------------

function EntregaProgressBar({ status }: { status: StatusEntregaEnum }) {
  const current = stageIndex(status);
  if (current === -1) return null; // não mostra para aguardando/devolvido/erro

  return (
    <div className="flex items-center gap-0 mt-2">
      {STAGES.map((stage, idx) => {
        const reached = idx <= current;
        const isLast = idx === STAGES.length - 1;
        const labels = ["Pago", "Separando", "Enviado", "Entregue"];
        return (
          <div key={stage} className="flex items-center flex-1 min-w-0">
            <div className="flex flex-col items-center gap-1 flex-shrink-0">
              <div
                className={cn(
                  "w-4 h-4 rounded-full border-2 transition-colors",
                  reached
                    ? "bg-pink border-pink"
                    : "bg-white border-dark-mid/20"
                )}
              />
              <span
                className={cn(
                  "text-[9px] font-medium whitespace-nowrap",
                  reached ? "text-pink" : "text-dark-mid/40"
                )}
              >
                {labels[idx]}
              </span>
            </div>
            {!isLast && (
              <div
                className={cn(
                  "flex-1 h-0.5 mx-1 transition-colors",
                  idx < current ? "bg-pink" : "bg-dark-mid/15"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export function Entregas({
  entregas,
  assinatura,
}: {
  entregas: EntregaRow[];
  assinatura: (AssinaturaRow & { planos: PlanoRow }) | null;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-dark">Entregas</h1>
        <p className="text-sm text-dark-mid mt-1">
          Histórico completo de todas as suas boxes.
        </p>
      </div>

      {entregas.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dark-mid/10 p-12 text-center">
          <Package className="h-12 w-12 mx-auto mb-3 text-dark-mid/30" />
          <p className="text-dark-mid text-sm">Nenhuma entrega registrada ainda.</p>
          <p className="text-dark-mid/60 text-xs mt-1">
            Sua primeira box chegará após a confirmação do pagamento.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {entregas.map((entrega) => {
            const cfg = statusMap[entrega.status] ?? statusMap.aguardando_pagamento;
            const Icon = cfg.icon;
            const showProgress = stageIndex(entrega.status) !== -1;

            return (
              <div
                key={entrega.id}
                className="bg-white rounded-2xl border border-dark-mid/10 p-5"
              >
                {/* Header row */}
                <div className="flex items-center justify-between mb-3">
                  <span className="font-semibold text-dark">
                    {formatCiclo(entrega.ciclo)}
                  </span>
                  <div className="flex items-center gap-2">
                    {/* NF-e button */}
                    {entrega.bling_nfe_url && (
                      <a
                        href={entrega.bling_nfe_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-dark-mid border border-dark-mid/20 rounded-lg px-2.5 py-1 hover:border-dark-mid/40 hover:text-dark transition-colors"
                      >
                        <FileText className="h-3 w-3" />
                        NF-e
                      </a>
                    )}
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full",
                        cfg.className
                      )}
                    >
                      <Icon className="h-3 w-3" />
                      {cfg.label}
                    </span>
                  </div>
                </div>

                {/* Plano */}
                {assinatura && (
                  <p className="text-xs text-dark-mid/70 mb-2">{assinatura.planos.nome}</p>
                )}

                {/* Progress bar */}
                {showProgress && <EntregaProgressBar status={entrega.status} />}

                {/* Tracking info */}
                {entrega.codigo_rastreio && (
                  <div className="mt-3 pt-3 border-t border-dark-mid/8 flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-dark-mid">Rastreio:</span>
                    {entrega.url_rastreio ? (
                      <a
                        href={entrega.url_rastreio}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-xs text-pink font-semibold hover:underline"
                      >
                        {entrega.codigo_rastreio}
                      </a>
                    ) : (
                      <span className="font-mono text-xs text-dark font-semibold">
                        {entrega.codigo_rastreio}
                      </span>
                    )}
                    {entrega.transportadora && (
                      <span className="text-xs text-dark-mid/60">
                        · {entrega.transportadora}
                      </span>
                    )}
                  </div>
                )}

                {/* Dates */}
                {(entrega.data_envio || entrega.data_entregue) && (
                  <div className="mt-2 text-xs text-dark-mid/60">
                    {entrega.data_envio && (
                      <span>Enviado em {formatDate(entrega.data_envio)}</span>
                    )}
                    {entrega.data_entregue && (
                      <span> · Entregue em {formatDate(entrega.data_entregue)}</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
