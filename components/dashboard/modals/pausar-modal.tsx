"use client";

import { useTransition, useEffect } from "react";
import { useFormState } from "react-dom";
import { X, Pause, CheckCircle2, AlertCircle } from "lucide-react";

import type { ActionState } from "@/app/(auth)/dashboard/actions";
import { pausarAssinatura } from "@/app/(auth)/dashboard/actions";
import { Button } from "@/components/ui/button";

const initialState: ActionState = { success: false };

export function PausarModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [state, formDispatch] = useFormState(pausarAssinatura, initialState);

  // Fecha automaticamente após sucesso
  useEffect(() => {
    if (state.success) {
      const timer = setTimeout(onClose, 2000);
      return () => clearTimeout(timer);
    }
  }, [state.success, onClose]);

  if (!isOpen) return null;

  function handleSubmit(formData: FormData) {
    startTransition(() => {
      formDispatch(formData);
    });
  }

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        {/* Modal */}
        <div
          className="bg-white rounded-2xl shadow-2xl w-full max-w-md"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-dark-mid/10">
            <div className="flex items-center gap-2">
              <Pause className="h-5 w-5 text-amber-500" />
              <h2 className="font-semibold text-dark text-lg">Pausar assinatura</h2>
            </div>
            <button
              onClick={onClose}
              className="text-dark-mid hover:text-dark transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5">
            {state.success && state.message ? (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <CheckCircle2 className="h-10 w-10 text-green" />
                <p className="font-semibold text-dark">{state.message}</p>
                <p className="text-sm text-dark-mid">Fechando automaticamente…</p>
              </div>
            ) : (
              <>
                {!state.success && state.error && (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    {state.error}
                  </div>
                )}

                <p className="text-sm text-dark-mid leading-relaxed">
                  Durante a pausa <strong>não haverá cobranças nem entregas</strong>.
                  Sua box retomará automaticamente após o período selecionado.
                </p>

                <form action={handleSubmit} className="space-y-4">
                  <fieldset className="space-y-3">
                    <legend className="text-sm font-semibold text-dark">
                      Por quanto tempo deseja pausar?
                    </legend>

                    {[
                      { value: "1", label: "1 mês", desc: "Próxima entrega pulada" },
                      { value: "2", label: "2 meses", desc: "Próximas 2 entregas puladas" },
                    ].map(({ value, label, desc }) => (
                      <label
                        key={value}
                        className="flex items-start gap-3 p-4 rounded-xl border-2 border-dark-mid/10 hover:border-amber-300 has-[:checked]:border-amber-400 has-[:checked]:bg-amber-50 cursor-pointer transition-colors"
                      >
                        <input
                          type="radio"
                          name="meses"
                          value={value}
                          defaultChecked={value === "1"}
                          className="mt-0.5 accent-amber-500"
                        />
                        <div>
                          <p className="font-semibold text-dark text-sm">{label}</p>
                          <p className="text-xs text-dark-mid">{desc}</p>
                        </div>
                      </label>
                    ))}
                  </fieldset>

                  <div className="flex gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={onClose}
                      className="flex-1"
                      disabled={isPending}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1 bg-amber-500 hover:bg-amber-600 text-white border-0"
                      disabled={isPending}
                    >
                      {isPending ? "Pausando..." : "Confirmar pausa"}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
