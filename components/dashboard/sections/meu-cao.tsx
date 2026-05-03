"use client";

import { useEffect, useTransition } from "react";
import { useFormState } from "react-dom";
import { PawPrint, CheckCircle2, AlertCircle } from "lucide-react";

import type { PetRow } from "@/types/database";
import type { ActionState } from "@/app/(auth)/dashboard/actions";
import { salvarPet } from "@/app/(auth)/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: ActionState = { success: false };

const inputClass =
  "flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-shadow duration-200";

export function MeuCao({ pet }: { pet: PetRow | null }) {
  const [isPending, startTransition] = useTransition();
  const [state, formDispatch] = useFormState(salvarPet, initialState);

  function handleSubmit(formData: FormData) {
    startTransition(() => {
      formDispatch(formData);
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-dark">Meu Cão</h1>
        <p className="text-sm text-dark-mid mt-1">
          Mantenha os dados do seu cão atualizados para personalizarmos sua box.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-dark-mid/10 p-6">
        {/* Feedback */}
        {state.success && state.message && (
          <div className="mb-5 flex items-center gap-2 bg-green/10 border border-green/30 rounded-xl px-4 py-3 text-sm text-green">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
            {state.message}
          </div>
        )}
        {!state.success && state.error && (
          <div className="mb-5 flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            {state.error}
          </div>
        )}

        <form action={handleSubmit} className="space-y-5">
          {/* ID oculto para update */}
          {pet?.id && <input type="hidden" name="id" value={pet.id} />}

          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-pink-light flex items-center justify-center text-2xl">
              {pet?.genero === "femea" ? "🐩" : "🐶"}
            </div>
            <div>
              <p className="font-semibold text-dark">{pet?.nome ?? "Cadastre seu cão"}</p>
              <p className="text-xs text-dark-mid">{pet?.raca ?? "Preencha os dados abaixo"}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Nome */}
            <div className="space-y-1.5">
              <Label htmlFor="nome">Nome do cão *</Label>
              <Input
                id="nome"
                name="nome"
                required
                defaultValue={pet?.nome ?? ""}
                placeholder="Ex: Rex"
              />
            </div>

            {/* Raça */}
            <div className="space-y-1.5">
              <Label htmlFor="raca">Raça</Label>
              <Input
                id="raca"
                name="raca"
                defaultValue={pet?.raca ?? ""}
                placeholder="Ex: Golden Retriever"
              />
            </div>

            {/* Porte */}
            <div className="space-y-1.5">
              <Label htmlFor="porte">Porte *</Label>
              <select
                id="porte"
                name="porte"
                required
                defaultValue={pet?.porte ?? "pequeno"}
                className={inputClass}
              >
                <option value="pequeno">Pequeno (4–10 kg)</option>
                <option value="medio">Médio (10–25 kg)</option>
                <option value="grande">Grande (acima de 25 kg)</option>
              </select>
            </div>

            {/* Gênero */}
            <div className="space-y-1.5">
              <Label htmlFor="genero">Gênero *</Label>
              <select
                id="genero"
                name="genero"
                required
                defaultValue={pet?.genero ?? "macho"}
                className={inputClass}
              >
                <option value="macho">Macho 🐶</option>
                <option value="femea">Fêmea 🐩</option>
              </select>
            </div>

            {/* Peso */}
            <div className="space-y-1.5">
              <Label htmlFor="peso">Peso (kg)</Label>
              <Input
                id="peso"
                name="peso"
                type="number"
                step="0.1"
                min="0.1"
                defaultValue={pet?.peso ?? ""}
                placeholder="Ex: 8.5"
              />
            </div>

            {/* Data de nascimento */}
            <div className="space-y-1.5">
              <Label htmlFor="data_nascimento">Data de nascimento</Label>
              <Input
                id="data_nascimento"
                name="data_nascimento"
                type="date"
                defaultValue={pet?.data_nascimento ?? ""}
              />
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Salvando..." : "Salvar dados do pet"}
              <PawPrint className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
