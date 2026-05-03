import {
  CheckCircle2,
  AlertCircle,
  Clock,
  Truck,
  Package,
  ExternalLink,
  Pause,
  Ban,
  TrendingUp,
  TrendingDown,
  MessageCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { DashboardData } from "@/components/dashboard/dashboard-shell";
import type {
  AssinaturaRow,
  PlanoRow,
  EntregaRow,
  StatusAssinaturaEnum,
  StatusEntregaEnum,
} from "@/types/database";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function statusAssinaturaLabel(status: StatusAssinaturaEnum): {
  label: string;
  className: string;
} {
  const map: Record<StatusAssinaturaEnum, { label: string; className: string }> = {
    ativo: { label: "Ativa", className: "bg-green/10 text-green" },
    pausado: { label: "Pausada", className: "bg-amber-50 text-amber-700" },
    inadimplente: { label: "Inadimplente", className: "bg-red-50 text-red-600" },
    cancelado: { label: "Cancelada", className: "bg-gray-100 text-gray-500" },
    trial: { label: "Trial", className: "bg-blue-50 text-blue-600" },
  };
  return map[status] ?? { label: status, className: "bg-gray-100 text-gray-500" };
}

function statusEntregaConfig(status: StatusEntregaEnum): {
  label: string;
  className: string;
  icon: React.ElementType;
} {
  const map: Record<
    StatusEntregaEnum,
    { label: string; className: string; icon: React.ElementType }
  > = {
    aguardando_pagamento: {
      label: "Aguardando pagamento",
      className: "bg-gray-100 text-gray-500",
      icon: Clock,
    },
    pagamento_confirmado: {
      label: "Pagamento confirmado",
      className: "bg-blue-50 text-blue-600",
      icon: CheckCircle2,
    },
    separando: {
      label: "Separando",
      className: "bg-amber-50 text-amber-700",
      icon: Package,
    },
    enviado: {
      label: "Enviado",
      className: "bg-blue-50 text-blue-600",
      icon: Truck,
    },
    entregue: {
      label: "Entregue",
      className: "bg-green/10 text-green",
      icon: CheckCircle2,
    },
    devolvido: {
      label: "Devolvido",
      className: "bg-red-50 text-red-600",
      icon: AlertCircle,
    },
    erro_bling: {
      label: "Erro de sistema",
      className: "bg-red-50 text-red-600",
      icon: AlertCircle,
    },
  };
  return (
    map[status] ?? {
      label: status,
      className: "bg-gray-100 text-gray-500",
      icon: Clock,
    }
  );
}

function periodicidadeLabel(p: string): string {
  const map: Record<string, string> = {
    mensal: "Mensal",
    semestral: "Semestral",
    anual: "Anual",
  };
  return map[p] ?? p;
}

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export function VisaoGeral({
  data,
  selectedAssinatura,
  nextEntrega,
  onPausar,
  onCancelar,
  onUpgrade,
}: {
  data: DashboardData;
  selectedAssinatura: (AssinaturaRow & { planos: PlanoRow }) | null;
  nextEntrega: EntregaRow | null;
  onPausar: () => void;
  onCancelar: () => void;
  onUpgrade: () => void;
}) {
  const { nextDelivery, stats } = data;
  const assinatura = selectedAssinatura;

  const precoMensal = assinatura
    ? assinatura.periodicidade === "mensal"
      ? assinatura.planos.preco_mensal
      : assinatura.periodicidade === "semestral"
      ? assinatura.planos.preco_semestral
      : assinatura.planos.preco_anual
    : null;

  // Downgrade via WhatsApp
  const whatsappDowngradeUrl = data.whatsappLink
    ? `${data.whatsappLink}?text=${encodeURIComponent(
        "Olá! Gostaria de fazer o downgrade da minha assinatura."
      )}`
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-dark">Visão Geral</h1>
        <p className="text-sm text-dark-mid mt-1">
          Acompanhe sua assinatura e próximas entregas.
        </p>
      </div>

      {/* Cards de stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-dark-mid/10 p-4 text-center">
          <p className="text-3xl font-bold text-pink">{stats.totalEntregas}</p>
          <p className="text-xs text-dark-mid mt-1">entregas recebidas</p>
        </div>
        <div className="bg-white rounded-2xl border border-dark-mid/10 p-4 text-center">
          <p className="text-3xl font-bold text-pink">{stats.mesesAssinante}</p>
          <p className="text-xs text-dark-mid mt-1">meses como assinante</p>
        </div>
      </div>

      {/* Card da assinatura */}
      {assinatura ? (
        <div className="bg-white rounded-2xl border border-dark-mid/10 p-6 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-dark-mid uppercase tracking-wide mb-1">
                Seu plano
              </p>
              <h2 className="text-lg font-bold text-dark">{assinatura.planos.nome}</h2>
              <p className="text-sm text-dark-mid">
                {periodicidadeLabel(assinatura.periodicidade)}
              </p>
            </div>
            <div className="text-right">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full",
                  statusAssinaturaLabel(assinatura.status).className
                )}
              >
                {statusAssinaturaLabel(assinatura.status).label}
              </span>
              <p className="text-xl font-bold text-dark mt-2">
                {formatCurrency(precoMensal)}
                <span className="text-sm font-normal text-dark-mid">/mês</span>
              </p>
            </div>
          </div>

          {assinatura.data_fim_fidelidade && (
            <p className="text-xs text-dark-mid bg-cream rounded-xl px-3 py-2">
              Fidelidade até{" "}
              <strong>
                {new Date(assinatura.data_fim_fidelidade).toLocaleDateString("pt-BR")}
              </strong>
            </p>
          )}

          {/* Ações */}
          {assinatura.status === "ativo" && (
            <div className="flex flex-wrap gap-3 pt-2 border-t border-dark-mid/10">
              <button
                onClick={onUpgrade}
                className="flex items-center gap-1.5 text-sm text-dark-mid hover:text-green transition-colors"
              >
                <TrendingUp className="h-4 w-4" />
                Fazer upgrade
              </button>
              {whatsappDowngradeUrl && (
                <a
                  href={whatsappDowngradeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-sm text-dark-mid hover:text-blue-600 transition-colors"
                >
                  <TrendingDown className="h-4 w-4" />
                  Fazer downgrade
                </a>
              )}
              <button
                onClick={onPausar}
                className="flex items-center gap-1.5 text-sm text-dark-mid hover:text-amber-600 transition-colors"
              >
                <Pause className="h-4 w-4" />
                Pausar
              </button>
              <button
                onClick={onCancelar}
                className="flex items-center gap-1.5 text-sm text-dark-mid hover:text-red-600 transition-colors"
              >
                <Ban className="h-4 w-4" />
                Cancelar
              </button>
            </div>
          )}
          {assinatura.status === "pausado" && (
            <div className="flex gap-3 pt-2 border-t border-dark-mid/10">
              <button
                onClick={onCancelar}
                className="flex items-center gap-2 text-sm text-dark-mid hover:text-red-600 transition-colors"
              >
                <Ban className="h-4 w-4" />
                Cancelar assinatura
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dark-mid/10 p-6 text-center text-dark-mid">
          <Package className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Nenhuma assinatura ativa no momento.</p>
          <a
            href="/assinar"
            className="inline-flex items-center gap-2 mt-4 text-sm font-semibold text-pink hover:underline"
          >
            <MessageCircle className="h-4 w-4" />
            Assinar agora
          </a>
        </div>
      )}

      {/* Card da próxima entrega */}
      <div className="bg-white rounded-2xl border border-dark-mid/10 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-dark-mid uppercase tracking-wide mb-1">
              Próxima entrega (aproximada)
            </p>
            <p className="font-semibold text-dark">{nextDelivery.date}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-pink">{nextDelivery.daysUntil}</p>
            <p className="text-xs text-dark-mid">
              {nextDelivery.daysUntil === 1 ? "dia" : "dias"}
            </p>
          </div>
        </div>

        {nextEntrega ? (
          <>
            {(() => {
              const cfg = statusEntregaConfig(nextEntrega.status);
              const Icon = cfg.icon;
              return (
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full",
                    cfg.className
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {cfg.label}
                </span>
              );
            })()}

            {nextEntrega.status === "enviado" && nextEntrega.codigo_rastreio && (
              <div className="bg-cream rounded-xl p-4 space-y-2">
                <p className="text-xs font-semibold text-dark-mid uppercase tracking-wide">
                  Código de rastreio
                </p>
                <p className="font-mono text-lg font-bold text-pink tracking-widest">
                  {nextEntrega.codigo_rastreio}
                </p>
                {nextEntrega.transportadora && (
                  <p className="text-xs text-dark-mid">{nextEntrega.transportadora}</p>
                )}
                {nextEntrega.url_rastreio && (
                  <a
                    href={nextEntrega.url_rastreio}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-pink font-medium hover:underline"
                  >
                    Rastrear envio <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-dark-mid">
            Sua box está sendo preparada com muito carinho! 🐾
          </p>
        )}
      </div>
    </div>
  );
}
