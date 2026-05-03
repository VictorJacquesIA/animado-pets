"use client";

import { useState, useTransition, useCallback } from "react";
import { useFormState } from "react-dom";
import { CheckCircle2, AlertCircle, MapPin, Search } from "lucide-react";

import type { ProfileRow, EnderecoRow } from "@/types/database";
import type { ActionState } from "@/app/(auth)/dashboard/actions";
import { salvarPerfil, salvarEndereco } from "@/app/(auth)/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: ActionState = { success: false };

const inputClass =
  "flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-shadow duration-200";

// ---------------------------------------------------------------------------
// Busca de CEP via ViaCEP
// ---------------------------------------------------------------------------

type ViaCEPResult = {
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
};

async function buscarCEP(cep: string): Promise<ViaCEPResult | null> {
  const clean = cep.replace(/\D/g, "");
  if (clean.length !== 8) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.erro ? null : data;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Formulário de dados pessoais
// ---------------------------------------------------------------------------

function FormPerfil({
  profile,
  email,
}: {
  profile: ProfileRow | null;
  email: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [state, formDispatch] = useFormState(salvarPerfil, initialState);

  function handleSubmit(formData: FormData) {
    startTransition(() => {
      formDispatch(formData);
    });
  }

  return (
    <div className="bg-white rounded-2xl border border-dark-mid/10 p-6 space-y-5">
      <h2 className="font-semibold text-dark">Dados pessoais</h2>

      {state.success && state.message && (
        <div className="flex items-center gap-2 bg-green/10 border border-green/30 rounded-xl px-4 py-3 text-sm text-green">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          {state.message}
        </div>
      )}
      {!state.success && state.error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {state.error}
        </div>
      )}

      <form action={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="nome">Nome completo *</Label>
            <Input
              id="nome"
              name="nome"
              required
              defaultValue={profile?.nome ?? ""}
              placeholder="Seu nome completo"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email-readonly">E-mail</Label>
            <Input
              id="email-readonly"
              type="email"
              value={email}
              disabled
              className="bg-cream cursor-not-allowed"
            />
            <p className="text-xs text-dark-mid/60">
              O e-mail não pode ser alterado aqui.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="telefone">Telefone / WhatsApp</Label>
            <Input
              id="telefone"
              name="telefone"
              type="tel"
              defaultValue={profile?.telefone ?? ""}
              placeholder="(11) 99999-9999"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cpf">CPF</Label>
            <Input
              id="cpf"
              name="cpf"
              defaultValue={profile?.cpf ?? ""}
              placeholder="000.000.000-00"
            />
          </div>
        </div>

        <Button type="submit" disabled={isPending}>
          {isPending ? "Salvando..." : "Salvar perfil"}
        </Button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Formulário de endereço com ViaCEP
// ---------------------------------------------------------------------------

function FormEndereco({ endereco }: { endereco: EnderecoRow | null }) {
  const [isPending, startTransition] = useTransition();
  const [state, formDispatch] = useFormState(salvarEndereco, initialState);
  const [cepLoading, setCepLoading] = useState(false);

  // Controlled fields para auto-preenchimento
  const [rua, setRua] = useState(endereco?.rua ?? "");
  const [bairro, setBairro] = useState(endereco?.bairro ?? "");
  const [cidade, setCidade] = useState(endereco?.cidade ?? "");
  const [estado, setEstado] = useState(endereco?.estado ?? "");
  const [cep, setCep] = useState(
    endereco?.cep
      ? endereco.cep.replace(/^(\d{5})(\d{3})$/, "$1-$2")
      : ""
  );

  const handleCepBlur = useCallback(async () => {
    const clean = cep.replace(/\D/g, "");
    if (clean.length !== 8) return;
    setCepLoading(true);
    const data = await buscarCEP(clean);
    if (data) {
      setRua(data.logradouro ?? "");
      setBairro(data.bairro ?? "");
      setCidade(data.localidade ?? "");
      setEstado(data.uf ?? "");
    }
    setCepLoading(false);
  }, [cep]);

  function handleSubmit(formData: FormData) {
    startTransition(() => {
      formDispatch(formData);
    });
  }

  return (
    <div className="bg-white rounded-2xl border border-dark-mid/10 p-6 space-y-5">
      <div className="flex items-center gap-2">
        <MapPin className="h-5 w-5 text-dark-mid" />
        <h2 className="font-semibold text-dark">Endereço de entrega</h2>
      </div>

      {state.success && state.message && (
        <div className="flex items-center gap-2 bg-green/10 border border-green/30 rounded-xl px-4 py-3 text-sm text-green">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          {state.message}
        </div>
      )}
      {!state.success && state.error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {state.error}
        </div>
      )}

      <form action={handleSubmit} className="space-y-4">
        {endereco?.id && <input type="hidden" name="id" value={endereco.id} />}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* CEP */}
          <div className="space-y-1.5">
            <Label htmlFor="cep">CEP *</Label>
            <div className="relative">
              <Input
                id="cep"
                name="cep"
                required
                value={cep}
                onChange={(e) => setCep(e.target.value)}
                onBlur={handleCepBlur}
                placeholder="00000-000"
                maxLength={9}
              />
              {cepLoading && (
                <Search className="absolute right-3 top-3 h-4 w-4 text-dark-mid animate-pulse" />
              )}
            </div>
          </div>

          {/* Rua */}
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="rua">Rua / Avenida *</Label>
            <Input
              id="rua"
              name="rua"
              required
              value={rua}
              onChange={(e) => setRua(e.target.value)}
              placeholder="Nome da rua"
            />
          </div>

          {/* Número */}
          <div className="space-y-1.5">
            <Label htmlFor="numero">Número *</Label>
            <Input
              id="numero"
              name="numero"
              required
              defaultValue={endereco?.numero ?? ""}
              placeholder="123"
            />
          </div>

          {/* Complemento */}
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="complemento">Complemento</Label>
            <Input
              id="complemento"
              name="complemento"
              defaultValue={endereco?.complemento ?? ""}
              placeholder="Apto, bloco, etc."
            />
          </div>

          {/* Bairro */}
          <div className="space-y-1.5">
            <Label htmlFor="bairro">Bairro *</Label>
            <Input
              id="bairro"
              name="bairro"
              required
              value={bairro}
              onChange={(e) => setBairro(e.target.value)}
              placeholder="Bairro"
            />
          </div>

          {/* Cidade */}
          <div className="space-y-1.5">
            <Label htmlFor="cidade">Cidade *</Label>
            <Input
              id="cidade"
              name="cidade"
              required
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="Cidade"
            />
          </div>

          {/* Estado */}
          <div className="space-y-1.5">
            <Label htmlFor="estado">Estado *</Label>
            <select
              id="estado"
              name="estado"
              required
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              className={inputClass}
            >
              <option value="">UF</option>
              {["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"].map(
                (uf) => <option key={uf} value={uf}>{uf}</option>
              )}
            </select>
          </div>
        </div>

        <Button type="submit" disabled={isPending || cepLoading}>
          {isPending ? "Salvando..." : "Salvar endereço"}
        </Button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export function MeuPerfil({
  profile,
  endereco,
  email,
}: {
  profile: ProfileRow | null;
  endereco: EnderecoRow | null;
  email: string;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-dark">Meu Perfil</h1>
        <p className="text-sm text-dark-mid mt-1">
          Gerencie seus dados pessoais e endereço de entrega.
        </p>
      </div>

      <FormPerfil profile={profile} email={email} />
      <FormEndereco endereco={endereco} />
    </div>
  );
}
