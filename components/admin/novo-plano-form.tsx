"use client";

import { useState, useTransition } from "react";
import { useFormState } from "react-dom";
import { Plus, Trash2, CheckCircle2, AlertCircle, Image as ImageIcon, X } from "lucide-react";
import type { PlanoActionState } from "@/app/(admin)/admin/planos/actions";
import { adminCriarPlano } from "@/app/(admin)/admin/planos/actions";

const init: PlanoActionState = { success: false };

const inputClass =
  "w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30";

export function NovoPLanoForm() {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [state, dispatch] = useFormState(adminCriarPlano, init);

  const [features, setFeatures] = useState<string[]>([]);
  const [newFeature, setNewFeature] = useState("");
  const [precoMensal, setPrecoMensal] = useState("");
  const [precoSemestral, setPrecoSemestral] = useState("");
  const [precoAnual, setPrecoAnual] = useState("");
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);

  const wrappedDispatch = (fd: FormData) => startTransition(() => dispatch(fd));

  function addFeature() {
    const trimmed = newFeature.trim();
    if (!trimmed) return;
    setFeatures((p) => [...p, trimmed]);
    setNewFeature("");
  }

  function handleFotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFotoPreview(URL.createObjectURL(file));
  }

  // Close and reset after success
  if (state.success && isOpen) {
    setIsOpen(false);
    setFeatures([]);
    setNewFeature("");
    setPrecoMensal("");
    setPrecoSemestral("");
    setPrecoAnual("");
    setFotoPreview(null);
  }

  return (
    <div>
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-2 text-sm font-medium bg-pink text-white rounded-xl px-4 py-2.5 hover:bg-pink/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Adicionar nova box
        </button>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <span className="font-semibold text-dark">Novo plano — Box</span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-dark transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form
            action={wrappedDispatch}
            encType="multipart/form-data"
            className="p-5 space-y-5"
          >
            {features.map((f, i) => (
              <input key={i} type="hidden" name="features[]" value={f} />
            ))}

            {state.error && (
              <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg bg-red-50 text-red-600">
                <AlertCircle className="h-3.5 w-3.5" />
                {state.error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="text-xs text-gray-500 mb-1 block">Nome *</label>
                <input name="nome" type="text" required className={inputClass} placeholder="Ex: Box Premium" />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs text-gray-500 mb-1 block">Descrição</label>
                <textarea name="descricao" rows={2} className={inputClass} placeholder="Descrição breve do plano" />
              </div>

              <div>
                <label className="text-xs text-gray-500 mb-1 block">Preço mensal (R$)</label>
                <input
                  name="preco_mensal"
                  type="number"
                  step="0.01"
                  min="0"
                  value={precoMensal}
                  onChange={(e) => setPrecoMensal(e.target.value)}
                  className={inputClass}
                  placeholder="59.90"
                />
              </div>

              <div>
                <label className="text-xs text-gray-500 mb-1 block">Preço semestral (R$)</label>
                <input
                  name="preco_semestral"
                  type="number"
                  step="0.01"
                  min="0"
                  value={precoSemestral}
                  onChange={(e) => setPrecoSemestral(e.target.value)}
                  className={inputClass}
                  placeholder="49.90"
                />
              </div>

              <div>
                <label className="text-xs text-gray-500 mb-1 block">Preço anual (R$)</label>
                <input
                  name="preco_anual"
                  type="number"
                  step="0.01"
                  min="0"
                  value={precoAnual}
                  onChange={(e) => setPrecoAnual(e.target.value)}
                  className={inputClass}
                  placeholder="44.90"
                />
              </div>

              <div>
                <label className="text-xs text-gray-500 mb-1 block">Meses de fidelidade</label>
                <input
                  name="meses_fidelidade"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue="0"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Features */}
            <div>
              <label className="text-xs text-gray-500 mb-2 block">Features incluídas</label>
              <ul className="space-y-1.5 mb-2">
                {features.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm">
                    <span className="flex-1 bg-gray-50 rounded-lg px-3 py-1.5 text-dark">{f}</span>
                    <button
                      type="button"
                      onClick={() => setFeatures((p) => p.filter((_, idx) => idx !== i))}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newFeature}
                  onChange={(e) => setNewFeature(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addFeature())}
                  placeholder="Nova feature…"
                  className={`${inputClass} flex-1`}
                />
                <button
                  type="button"
                  onClick={addFeature}
                  className="flex items-center gap-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-dark rounded-lg px-3 py-2"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </div>

            {/* Foto */}
            <div>
              <label className="text-xs text-gray-500 mb-2 block">Foto do plano</label>
              <div className="flex items-center gap-4">
                {fotoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fotoPreview} alt="Preview" className="w-16 h-16 rounded-xl object-cover border border-gray-200" />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center text-gray-300">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                )}
                <input
                  name="foto"
                  type="file"
                  accept="image/*"
                  onChange={handleFotoChange}
                  className="text-sm text-gray-600 file:mr-3 file:text-xs file:font-medium file:bg-gray-100 file:border-0 file:rounded-lg file:px-3 file:py-1.5 file:cursor-pointer hover:file:bg-gray-200"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex-1 text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="flex-1 text-sm font-medium bg-dark text-white rounded-lg px-4 py-2.5 hover:bg-dark/90 transition-colors disabled:opacity-50"
              >
                {isPending ? "Criando…" : "Criar plano"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Success toast after creation */}
      {state.success && state.message && (
        <div className="flex items-center gap-2 text-sm px-4 py-3 rounded-xl bg-green/10 text-green mt-3">
          <CheckCircle2 className="h-4 w-4" />
          {state.message}
        </div>
      )}
    </div>
  );
}
