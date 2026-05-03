"use client";

import { useTransition } from "react";
import { useFormState } from "react-dom";
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CicloActionState } from "@/app/(admin)/admin/ciclo/actions";
import { adminReprocessarFalhas } from "@/app/(admin)/admin/ciclo/actions";

export function ReprocessarFalhasForm({ falhasCount }: { falhasCount: number }) {
  const [isPending, startTransition] = useTransition();
  const [state, dispatch] = useFormState(adminReprocessarFalhas, { success: false });

  return (
    <form
      action={(fd) => startTransition(() => dispatch(fd))}
      className="bg-red-50 border border-red-100 rounded-2xl px-5 py-4 flex items-center justify-between gap-4"
    >
      <div>
        <p className="text-sm font-semibold text-red-700">
          {falhasCount} pedido{falhasCount !== 1 ? "s" : ""} com falha no Bling
        </p>
        <p className="text-xs text-red-500">Clique para tentar criar novamente os pedidos com erro.</p>
        {state.message && (
          <p className={cn("flex items-center gap-1 text-xs mt-1.5", state.success ? "text-green" : "text-red-600")}>
            {state.success ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
            {state.message}
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="shrink-0 flex items-center gap-2 text-sm font-medium bg-dark text-white rounded-lg px-4 py-2 hover:bg-dark/90 transition-colors disabled:opacity-50"
      >
        <RefreshCw className={cn("h-4 w-4", isPending && "animate-spin")} />
        {isPending ? "Reprocessando…" : "Reprocessar falhas"}
      </button>
    </form>
  );
}
