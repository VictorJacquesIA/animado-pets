"use client";

import { useState, useTransition } from "react";
import { useFormState } from "react-dom";
import { CheckCircle2, AlertCircle, Save } from "lucide-react";
import type { ConteudoSiteRow } from "@/types/database";
import { adminSalvarConteudo, adminSalvarImagemConteudo } from "@/app/(admin)/admin/conteudo/actions";
import type { ConteudoActionState } from "@/app/(admin)/admin/conteudo/actions";
import type { SecaoConfig, CampoConfig } from "@/app/(admin)/admin/conteudo/page";

const init: ConteudoActionState = { success: false };

function CampoForm({
  campo,
  secao,
  row,
}: {
  campo: CampoConfig;
  secao: string;
  row: ConteudoSiteRow | undefined;
}) {
  const [isPending, startTransition] = useTransition();
  const [state, dispatch] = useFormState(
    campo.tipo === "image" ? adminSalvarImagemConteudo : adminSalvarConteudo,
    init
  );

  const wrappedDispatch = (fd: FormData) => startTransition(() => dispatch(fd));

  const inputClass =
    "w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30 bg-white";

  if (campo.tipo === "image") {
    return (
      <form
        action={wrappedDispatch}
        encType="multipart/form-data"
        className="space-y-2"
      >
        <input type="hidden" name="chave" value={campo.chave} />
        <input type="hidden" name="secao" value={secao} />
        <label className="text-xs font-medium text-gray-700 block">{campo.label}</label>
        <div className="flex items-center gap-3">
          {row?.valor_imagem_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={row.valor_imagem_url}
              alt={campo.label}
              className="w-16 h-16 rounded-lg object-cover border border-gray-200 shrink-0"
            />
          )}
          <input
            name="imagem"
            type="file"
            accept="image/*"
            required
            className="text-sm text-gray-600 file:mr-3 file:text-xs file:font-medium file:bg-gray-100 file:border-0 file:rounded-lg file:px-3 file:py-1.5 file:cursor-pointer hover:file:bg-gray-200 flex-1"
          />
          <button
            type="submit"
            disabled={isPending}
            className="shrink-0 flex items-center gap-1.5 text-xs font-medium bg-dark text-white rounded-lg px-3 py-2 hover:bg-dark/90 transition-colors disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {isPending ? "…" : "Salvar"}
          </button>
        </div>
        {(state.success || state.error) && (
          <div className={`flex items-center gap-1.5 text-xs ${state.success ? "text-green" : "text-red-600"}`}>
            {state.success ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
            {state.message ?? state.error}
          </div>
        )}
      </form>
    );
  }

  return (
    <form action={wrappedDispatch} className="space-y-2">
      <input type="hidden" name="chave" value={campo.chave} />
      <input type="hidden" name="secao" value={secao} />
      <label className="text-xs font-medium text-gray-700 block">{campo.label}</label>
      <div className="flex gap-2">
        {campo.tipo === "textarea" ? (
          <textarea
            name="valor_texto"
            rows={3}
            defaultValue={row?.valor_texto ?? ""}
            className={`${inputClass} flex-1`}
          />
        ) : (
          <input
            name="valor_texto"
            type="text"
            defaultValue={row?.valor_texto ?? ""}
            className={`${inputClass} flex-1`}
          />
        )}
        <button
          type="submit"
          disabled={isPending}
          className="shrink-0 self-start flex items-center gap-1.5 text-xs font-medium bg-dark text-white rounded-lg px-3 py-2 hover:bg-dark/90 transition-colors disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {isPending ? "…" : "Salvar"}
        </button>
      </div>
      {(state.success || state.error) && (
        <div className={`flex items-center gap-1.5 text-xs ${state.success ? "text-green" : "text-red-600"}`}>
          {state.success ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
          {state.message ?? state.error}
        </div>
      )}
    </form>
  );
}

export function ConteudoEditor({
  secao,
  conteudoMap,
}: {
  secao: SecaoConfig;
  conteudoMap: Map<string, ConteudoSiteRow>;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <button
        onClick={() => setIsOpen((o) => !o)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors"
      >
        <span className="font-semibold text-dark">{secao.label}</span>
        <span className="text-xs text-gray-400">{secao.campos.length} campos</span>
      </button>

      {isOpen && (
        <div className="border-t border-gray-100 px-5 py-5 space-y-5">
          {secao.campos.map((campo) => (
            <CampoForm
              key={campo.chave}
              campo={campo}
              secao={secao.id}
              row={conteudoMap.get(campo.chave)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
