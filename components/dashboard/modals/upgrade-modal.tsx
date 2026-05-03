"use client";

import { useState, useTransition } from "react";
import { X, TrendingUp, CheckCircle2, AlertCircle, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AssinaturaRow, PlanoRow } from "@/types/database";
import { Button } from "@/components/ui/button";

type PeriodicidadeOption = {
  value: "semestral" | "anual";
  label: string;
  desconto: string;
};

const PERIODICIDADE_OPTIONS: PeriodicidadeOption[] = [
  { value: "semestral", label: "Semestral", desconto: "6 meses de fidelidade" },
  { value: "anual", label: "Anual", desconto: "12 meses de fidelidade" },
];

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function precoParaPeriodicidade(
  plano: PlanoRow,
  periodicidade: "mensal" | "semestral" | "anual"
): number | null {
  if (periodicidade === "mensal") return plano.preco_mensal;
  if (periodicidade === "semestral") return plano.preco_semestral;
  return plano.preco_anual;
}

export function UpgradeModal({
  isOpen,
  onClose,
  assinatura,
  planos,
}: {
  isOpen: boolean;
  onClose: () => void;
  assinatura: (AssinaturaRow & { planos: PlanoRow }) | null;
  planos: PlanoRow[];
}) {
  const [selectedPeriod, setSelectedPeriod] = useState<
    "semestral" | "anual" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (!isOpen) return null;

  const plano = assinatura?.planos;
  const currentPeriod = assinatura?.periodicidade;

  // Only show options that are "higher" than current
  const periodoOrdem = { mensal: 0, semestral: 1, anual: 2 };
  const availableOptions = PERIODICIDADE_OPTIONS.filter(
    (opt) =>
      periodoOrdem[opt.value] > periodoOrdem[currentPeriod ?? "mensal"]
  );

  const currentPrice = plano
    ? precoParaPeriodicidade(plano, currentPeriod ?? "mensal")
    : null;

  const selectedPrice =
    plano && selectedPeriod
      ? precoParaPeriodicidade(plano, selectedPeriod)
      : null;

  const diff =
    currentPrice != null && selectedPrice != null
      ? currentPrice - selectedPrice
      : null;

  // Day-based tip: ≤18 = starts this month, ≥19 = starts next month
  const today = new Date();
  const dia = today.getDate();
  const inicioLabel =
    dia <= 18
      ? "A nova cobrança começa neste ciclo (dia 20)"
      : "A nova cobrança começa no próximo ciclo (dia 20 do mês seguinte)";

  function handleClose() {
    setSelectedPeriod(null);
    setError(null);
    setSuccess(false);
    onClose();
  }

  function handleConfirm() {
    if (!assinatura || !selectedPeriod) return;
    setError(null);

    startTransition(async () => {
      try {
        const res = await fetch("/api/mp/upgrade-assinatura", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assinaturaId: assinatura.id,
            novaPeriodicidade: selectedPeriod,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error ?? "Erro ao processar upgrade. Tente novamente.");
        } else {
          setSuccess(true);
          setTimeout(handleClose, 2000);
        }
      } catch {
        setError("Erro de conexão. Tente novamente.");
      }
    });
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-dark-mid/10 sticky top-0 bg-white rounded-t-2xl z-10">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-green" />
            <h2 className="font-semibold text-dark text-lg">Fazer upgrade</h2>
          </div>
          <button onClick={handleClose} className="text-dark-mid hover:text-dark transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {success ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <CheckCircle2 className="h-12 w-12 text-green" />
              <p className="font-semibold text-dark text-lg">Upgrade realizado!</p>
              <p className="text-sm text-dark-mid">
                Sua assinatura foi atualizada com sucesso.
              </p>
            </div>
          ) : (
            <>
              {error && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  {error}
                </div>
              )}

              {/* Plano atual */}
              {plano && (
                <div className="bg-cream rounded-xl p-4 space-y-1">
                  <p className="text-xs font-semibold text-dark-mid uppercase tracking-wide">
                    Plano atual
                  </p>
                  <p className="font-semibold text-dark">{plano.nome}</p>
                  <p className="text-sm text-dark-mid">
                    {currentPeriod &&
                      currentPeriod.charAt(0).toUpperCase() + currentPeriod.slice(1)}{" "}
                    · {formatCurrency(currentPrice)}/mês
                  </p>
                </div>
              )}

              {availableOptions.length === 0 ? (
                <p className="text-sm text-dark-mid text-center py-4">
                  Você já está no plano de maior periodicidade disponível.
                </p>
              ) : (
                <>
                  <p className="text-sm font-semibold text-dark">
                    Selecione a nova periodicidade:
                  </p>

                  <div className="space-y-2">
                    {availableOptions.map((opt) => {
                      const price = plano
                        ? precoParaPeriodicidade(plano, opt.value)
                        : null;
                      const economia =
                        currentPrice != null && price != null
                          ? currentPrice - price
                          : null;
                      return (
                        <label
                          key={opt.value}
                          className={cn(
                            "flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-colors",
                            selectedPeriod === opt.value
                              ? "border-green bg-green/5"
                              : "border-dark-mid/10 hover:border-green/40"
                          )}
                        >
                          <input
                            type="radio"
                            name="periodo"
                            value={opt.value}
                            checked={selectedPeriod === opt.value}
                            onChange={() => setSelectedPeriod(opt.value)}
                            className="mt-0.5 accent-green"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="font-semibold text-dark">{opt.label}</p>
                              <p className="font-bold text-dark">
                                {formatCurrency(price)}
                                <span className="text-xs font-normal text-dark-mid">/mês</span>
                              </p>
                            </div>
                            <p className="text-xs text-dark-mid mt-0.5">{opt.desconto}</p>
                            {economia != null && economia > 0 && (
                              <p className="text-xs text-green font-semibold mt-1">
                                Economia de {formatCurrency(economia)}/mês
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {selectedPeriod && (
                    <div className="bg-cream rounded-xl p-3 space-y-1 text-xs text-dark-mid">
                      <p>
                        Novo valor:{" "}
                        <strong className="text-dark">
                          {formatCurrency(selectedPrice)}/mês
                        </strong>
                      </p>
                      {diff != null && diff > 0 && (
                        <p>
                          Economia de{" "}
                          <strong className="text-green">{formatCurrency(diff)}/mês</strong>
                        </p>
                      )}
                      <p className="text-dark-mid/70">{inicioLabel}</p>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={handleClose}
                      disabled={isPending}
                    >
                      Cancelar
                    </Button>
                    <Button
                      className="flex-1 bg-green hover:bg-green/90 text-white border-0"
                      onClick={handleConfirm}
                      disabled={!selectedPeriod || isPending}
                    >
                      {isPending ? "Processando..." : "Confirmar upgrade"}
                      {!isPending && <ChevronRight className="ml-1 h-4 w-4" />}
                    </Button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
