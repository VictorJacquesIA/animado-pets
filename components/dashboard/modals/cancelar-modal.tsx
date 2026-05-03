"use client";

import { useState, useTransition, useEffect } from "react";
import { useFormState } from "react-dom";
import { X, Ban, CheckCircle2, AlertCircle, ChevronRight, Star, Package, PawPrint } from "lucide-react";

import type { AssinaturaRow, PlanoRow } from "@/types/database";
import type { ActionState } from "@/app/(auth)/dashboard/actions";
import { cancelarAssinatura } from "@/app/(auth)/dashboard/actions";
import { calcularMulta, formatarMulta } from "@/lib/assinaturas/multa";
import { Button } from "@/components/ui/button";

const initialState: ActionState = { success: false };

const MOTIVOS = [
  "Preço muito alto",
  "Meu pet não gostou dos produtos",
  "Estou passando por dificuldades financeiras",
  "Vou testar outro serviço",
  "Meu pet faleceu",
  "Mudança de endereço / país",
  "Outro motivo",
];

const BENEFICIOS = [
  { icon: Package, text: "Produtos artesanais selecionados todo mês" },
  { icon: PawPrint, text: "Box personalizada para o porte do seu cão" },
  { icon: Star, text: "Descontos exclusivos para assinantes" },
];

type Step = 1 | 2 | 3;

export function CancelarModal({
  isOpen,
  onClose,
  assinatura,
}: {
  isOpen: boolean;
  onClose: () => void;
  assinatura: (AssinaturaRow & { planos: PlanoRow }) | null;
}) {
  const [step, setStep] = useState<Step>(1);
  const [motivoSelecionado, setMotivoSelecionado] = useState("");
  const [isPending, startTransition] = useTransition();
  const [state, formDispatch] = useFormState(cancelarAssinatura, initialState);

  const multa = assinatura ? calcularMulta(assinatura) : 0;

  // Fecha após sucesso
  useEffect(() => {
    if (state.success) {
      const timer = setTimeout(onClose, 2500);
      return () => clearTimeout(timer);
    }
  }, [state.success, onClose]);

  // Reseta ao abrir/fechar
  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setMotivoSelecionado("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  function handleSubmit(formData: FormData) {
    formData.set("motivo", motivoSelecionado);
    startTransition(() => {
      formDispatch(formData);
    });
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-dark-mid/10 sticky top-0 bg-white rounded-t-2xl z-10">
          <div className="flex items-center gap-2">
            <Ban className="h-5 w-5 text-red-500" />
            <h2 className="font-semibold text-dark text-lg">Cancelar assinatura</h2>
          </div>
          <button onClick={onClose} className="text-dark-mid hover:text-dark transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step indicators */}
        {!state.success && (
          <div className="px-6 pt-4 flex items-center gap-2">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    s === step
                      ? "bg-red-500 text-white"
                      : s < step
                      ? "bg-green text-white"
                      : "bg-gray-100 text-gray-400"
                  }`}
                >
                  {s < step ? "✓" : s}
                </div>
                {s < 3 && <div className={`flex-1 h-0.5 w-8 ${s < step ? "bg-green" : "bg-gray-100"}`} />}
              </div>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="p-6">
          {state.success ? (
            /* Sucesso */
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <CheckCircle2 className="h-12 w-12 text-green" />
              <p className="font-semibold text-dark text-lg">{state.message}</p>
              <p className="text-sm text-dark-mid">
                Você pode reativar sua assinatura a qualquer momento.
              </p>
              <p className="text-xs text-dark-mid/60">Fechando automaticamente…</p>
            </div>
          ) : (
            <>
              {!state.success && state.error && (
                <div className="mb-4 flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  {state.error}
                </div>
              )}

              {/* Etapa 1 — Benefícios */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <p className="font-semibold text-dark">Tem certeza que quer cancelar?</p>
                    <p className="text-sm text-dark-mid mt-1">
                      Você vai perder acesso a todos esses benefícios:
                    </p>
                  </div>

                  <div className="space-y-3">
                    {BENEFICIOS.map(({ icon: Icon, text }) => (
                      <div key={text} className="flex items-start gap-3 bg-cream rounded-xl p-3">
                        <Icon className="h-5 w-5 text-pink flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-dark">{text}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={onClose}
                    >
                      Manter assinatura
                    </Button>
                    <Button
                      className="flex-1 bg-red-500 hover:bg-red-600 text-white border-0"
                      onClick={() => setStep(2)}
                    >
                      Continuar
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Etapa 2 — Motivo */}
              {step === 2 && (
                <div className="space-y-5">
                  <p className="font-semibold text-dark">Por que você está cancelando?</p>

                  <div className="space-y-2">
                    {MOTIVOS.map((motivo) => (
                      <label
                        key={motivo}
                        className="flex items-center gap-3 p-3 rounded-xl border-2 border-dark-mid/10 hover:border-red-300 has-[:checked]:border-red-400 has-[:checked]:bg-red-50 cursor-pointer transition-colors"
                      >
                        <input
                          type="radio"
                          name="motivo-display"
                          value={motivo}
                          checked={motivoSelecionado === motivo}
                          onChange={() => setMotivoSelecionado(motivo)}
                          className="accent-red-500"
                        />
                        <span className="text-sm text-dark">{motivo}</span>
                      </label>
                    ))}
                  </div>

                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => setStep(1)}
                    >
                      Voltar
                    </Button>
                    <Button
                      className="flex-1 bg-red-500 hover:bg-red-600 text-white border-0"
                      onClick={() => setStep(3)}
                      disabled={!motivoSelecionado}
                    >
                      Continuar
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Etapa 3 — Confirmação */}
              {step === 3 && (
                <div className="space-y-5">
                  <p className="font-semibold text-dark">Confirmar cancelamento</p>

                  {multa > 0 && assinatura?.data_fim_fidelidade ? (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2">
                      <p className="text-sm font-semibold text-red-700">
                        ⚠ Cancelamento com multa
                      </p>
                      <p className="text-sm text-red-600">
                        Você está cancelando durante o período de fidelidade
                        (válido até{" "}
                        {new Date(assinatura.data_fim_fidelidade).toLocaleDateString("pt-BR")}).
                      </p>
                      <p className="text-2xl font-bold text-red-700">
                        {formatarMulta(multa)}
                      </p>
                      <p className="text-xs text-red-500">
                        Este valor será cobrado automaticamente pelo Mercado Pago.
                      </p>
                    </div>
                  ) : (
                    <div className="bg-green/10 border border-green/30 rounded-xl p-4">
                      <p className="text-sm text-green font-medium">
                        ✓ Cancelamento sem multa
                      </p>
                      <p className="text-xs text-dark-mid mt-1">
                        Não há cobrança adicional. Sua assinatura será encerrada
                        ao final do ciclo atual.
                      </p>
                    </div>
                  )}

                  <div className="bg-cream rounded-xl p-3 text-xs text-dark-mid">
                    <p>Motivo informado: <strong>{motivoSelecionado}</strong></p>
                  </div>

                  <form action={handleSubmit}>
                    <input type="hidden" name="motivo" value={motivoSelecionado} />
                    <div className="flex gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1"
                        onClick={() => setStep(2)}
                        disabled={isPending}
                      >
                        Voltar
                      </Button>
                      <Button
                        type="submit"
                        className="flex-1 bg-red-500 hover:bg-red-600 text-white border-0"
                        disabled={isPending}
                      >
                        {isPending ? "Cancelando..." : "Confirmar cancelamento"}
                      </Button>
                    </div>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
