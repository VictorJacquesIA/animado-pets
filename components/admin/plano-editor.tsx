"use client";

import { useState, useTransition } from "react";
import { useFormState } from "react-dom";
import { CheckCircle2, AlertCircle, Plus, Trash2, Image as ImageIcon } from "lucide-react";
import type { PlanoRow } from "@/types/database";
import { adminSalvarPlano, adminTogglePlano } from "@/app/(admin)/admin/planos/actions";
import type { PlanoActionState } from "@/app/(admin)/admin/planos/actions";

const init: PlanoActionState = { success: false };

function calcularEconomia(mensal: number | null, total: number | null, meses: number): string | null {
  if (!mensal || !total || meses <= 1) return null;
  const semDesconto = mensal * meses;
  const economia = semDesconto - total;
  if (economia <= 0) return null;
  return economia.toFixed(2).replace(".", ",");
}

export function PlanoEditor({ plano }: { plano: PlanoRow }) {
  const [isPending, startTransition] = useTransition();
  const [saveState, saveDispatch] = useFormState(adminSalvarPlano, init);
  const [toggleState, toggleDispatch] = useFormState(adminTogglePlano, init);

  const [features, setFeatures] = useState<string[]>(plano.features ?? []);
  const [newFeature, setNewFeature] = useState("");
  const [precoMensal, setPrecoMensal] = useState<string>(plano.preco_mensal?.toString() ?? "");
  const [precoSemestral, setPrecoSemestral] = useState<string>(plano.preco_semestral?.toString() ?? "");
  const [precoAnual, setPrecoAnual] = useState<string>(plano.preco_anual?.toString() ?? "");
  const [fotoPreview, setFotoPreview] = useState<string | null>(plano.imagem_url ?? null);
  const [isOpen, setIsOpen] = useState(false);

  const dispatch = (fn: (fd: FormData) => void) => (fd: FormData) =>
    startTransition(() => fn(fd));

  function addFeature() {
    const trimmed = newFeature.trim();
    if (!trimmed) return;
    setFeatures((prev) => [...prev, trimmed]);
    setNewFeature("");
  }

  function removeFeature(i: number) {
    setFeatures((prev) => prev.filter((_, idx) => idx !== i));
  }

  function handleFotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFotoPreview(url);
  }

  const eco6 = calcularEconomia(Number(precoMensal) || null, Number(precoSemestral) || null, 6);
  const eco12 = calcularEconomia(Number(precoMensal) || null, Number(precoAnual) || null, 12);

  const inputClass = "w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30";

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsOpen((o) => !o)}
            className="font-semibold text-dark hover:text-pink transition-colors"
          >
            {plano.nome}
          </button>
          <span className="text-xs text-gray-400 capitalize">{plano.tipo}</span>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
              plano.ativo ? "bg-green/10 text-green" : "bg-gray-100 text-gray-500"
            }`}
          >
            {plano.ativo ? "Ativo" : "Inativo"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* Toggle ativo */}
          <form action={dispatch(toggleDispatch)}>
            <input type="hidden" name="id" value={plano.id} />
            <input type="hidden" name="ativo" value={String(plano.ativo)} />
            <button
              type="submit"
              disabled={isPending}
              className="text-xs text-gray-500 hover:text-dark border border-gray-200 rounded-lg px-3 py-1.5 transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              {plano.ativo ? "Desativar" : "Ativar"}
            </button>
          </form>
          <button
            onClick={() => setIsOpen((o) => !o)}
            className="text-xs text-pink hover:underline font-medium"
          >
            {isOpen ? "Fechar" : "Editar"}
          </button>
        </div>
      </div>

      {/* Toggle feedback */}
      {(toggleState.success || toggleState.error) && (
        <div className={`flex items-center gap-2 text-xs px-5 py-2 ${toggleState.success ? "bg-green/5 text-green" : "bg-red-50 text-red-600"}`}>
          {toggleState.success ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
          {toggleState.message ?? toggleState.error}
        </div>
      )}

      {/* Editor */}
      {isOpen && (
        <form
          action={dispatch(saveDispatch)}
          encType="multipart/form-data"
          className="p-5 space-y-5"
        >
          <input type="hidden" name="id" value={plano.id} />

          {/* Hidden features */}
          {features.map((f, i) => (
            <input key={i} type="hidden" name="features[]" value={f} />
          ))}

          {/* Save feedback */}
          {(saveState.success || saveState.error) && (
            <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${saveState.success ? "bg-green/10 text-green" : "bg-red-50 text-red-600"}`}>
              {saveState.success ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
              {saveState.message ?? saveState.error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Nome */}
            <div className="sm:col-span-2">
              <label className="text-xs text-gray-500 mb-1 block">Nome</label>
              <input name="nome" type="text" defaultValue={plano.nome} required className={inputClass} />
            </div>

            {/* Descrição */}
            <div className="sm:col-span-2">
              <label className="text-xs text-gray-500 mb-1 block">Descrição</label>
              <textarea
                name="descricao"
                rows={3}
                defaultValue={plano.descricao ?? ""}
                className={inputClass}
              />
            </div>

            {/* Preços */}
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
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">
                Preço semestral (R$)
                {eco6 && (
                  <span className="ml-2 text-green font-medium">economia R$ {eco6}</span>
                )}
              </label>
              <input
                name="preco_semestral"
                type="number"
                step="0.01"
                min="0"
                value={precoSemestral}
                onChange={(e) => setPrecoSemestral(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">
                Preço anual (R$)
                {eco12 && (
                  <span className="ml-2 text-green font-medium">economia R$ {eco12}</span>
                )}
              </label>
              <input
                name="preco_anual"
                type="number"
                step="0.01"
                min="0"
                value={precoAnual}
                onChange={(e) => setPrecoAnual(e.target.value)}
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
                    onClick={() => removeFeature(i)}
                    className="text-gray-400 hover:text-red-500 transition-colors"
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
                className="flex items-center gap-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-dark rounded-lg px-3 py-2 transition-colors"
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
                <img
                  src={fotoPreview}
                  alt="Preview"
                  className="w-20 h-20 rounded-xl object-cover border border-gray-200"
                />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center text-gray-300">
                  <ImageIcon className="h-6 w-6" />
                </div>
              )}
              <div>
                <input
                  name="foto"
                  type="file"
                  accept="image/*"
                  onChange={handleFotoChange}
                  className="text-sm text-gray-600 file:mr-3 file:text-xs file:font-medium file:bg-gray-100 file:border-0 file:rounded-lg file:px-3 file:py-1.5 file:cursor-pointer hover:file:bg-gray-200"
                />
                <p className="text-xs text-gray-400 mt-1">JPEG ou PNG · máx 2 MB</p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full text-sm font-medium bg-dark text-white rounded-lg px-4 py-2.5 hover:bg-dark/90 transition-colors disabled:opacity-50"
          >
            {isPending ? "Salvando…" : "Salvar plano"}
          </button>
        </form>
      )}
    </div>
  );
}
