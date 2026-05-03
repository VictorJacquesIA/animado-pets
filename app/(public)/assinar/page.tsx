"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ChevronRight,
  ChevronLeft,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Dog,
  Package,
  MapPin,
  User,
  Shield,
  Info,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { cadastrarLeadTapete } from "@/app/actions/leads-tapete";
import { calcularFreteBox } from "@/lib/frete/calcular";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PlanoRow } from "@/types/database";

// =============================================================================
// Tipos e constantes
// =============================================================================

type Periodicidade = "mensal" | "semestral" | "anual";
type Porte = "micro" | "pequeno" | "medio" | "grande";
type Genero = "macho" | "femea";

const PORTE_LABELS: Record<Porte, string> = {
  micro: "Micro (até 5 kg)",
  pequeno: "Pequeno (5–10 kg)",
  medio: "Médio (10–25 kg)",
  grande: "Grande (acima de 25 kg)",
};

const PERI_LABELS: Record<Periodicidade, string> = {
  mensal: "Mensal",
  semestral: "Semestral",
  anual: "Anual",
};

const FIDELIDADE_INFO: Record<
  Periodicidade,
  { badge: string; badgeColor: string; detalhe: string }
> = {
  mensal: {
    badge: "Sem fidelidade",
    badgeColor: "bg-green/10 text-green",
    detalhe: "Cancele quando quiser, sem multa.",
  },
  semestral: {
    badge: "Fidelidade de 6 meses",
    badgeColor: "bg-yellow/20 text-yellow-700",
    detalhe: "Renova automaticamente. Cancelamento antecipado sujeito a multa.",
  },
  anual: {
    badge: "Fidelidade de 12 meses",
    badgeColor: "bg-pink/10 text-pink",
    detalhe: "Renova automaticamente. Cancelamento antecipado sujeito a multa.",
  },
};

// =============================================================================
// Schema do formulário completo
// =============================================================================

const schema = z.object({
  // Step 1
  petNome: z.string().min(1, "Digite o nome do seu pet"),
  petGenero: z.enum(["macho", "femea"] as const, {
    message: "Selecione o gênero",
  }),
  // Step 2
  petPorte: z.enum(["micro", "pequeno", "medio", "grande"] as const, {
    message: "Selecione o porte",
  }),
  // Step 3
  planoSlug: z.string().min(1, "Selecione um plano"),
  periodicidade: z.enum(["mensal", "semestral", "anual"] as const),
  // Step 4 — upsell (sempre válido, skip é permitido)
  upsellTapete: z.boolean(),
  // Step 5
  nomeCompleto: z.string().min(3, "Nome completo é obrigatório"),
  email: z.string().email("E-mail inválido"),
  cpf: z
    .string()
    .min(11, "CPF inválido")
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length === 11, "CPF deve ter 11 dígitos"),
  telefone: z
    .string()
    .min(10, "Telefone inválido")
    .transform((v) => v.replace(/\D/g, "")),
  cep: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length === 8, "CEP deve ter 8 dígitos"),
  rua: z.string().min(1, "Rua é obrigatória"),
  numero: z.string().min(1, "Número é obrigatório"),
  complemento: z.string().optional(),
  bairro: z.string().min(1, "Bairro é obrigatório"),
  cidade: z.string().min(1, "Cidade é obrigatória"),
  estado: z
    .string()
    .length(2, "UF deve ter 2 letras")
    .transform((v) => v.toUpperCase()),
});

type FormData = z.infer<typeof schema>;

// Campos que pertencem a cada step (para trigger seletivo)
const STEP_FIELDS: Record<number, (keyof FormData)[]> = {
  1: ["petNome", "petGenero"],
  2: ["petPorte"],
  3: ["planoSlug", "periodicidade"],
  4: [],
  5: [
    "nomeCompleto",
    "email",
    "cpf",
    "telefone",
    "cep",
    "rua",
    "numero",
    "bairro",
    "cidade",
    "estado",
  ],
};

// =============================================================================
// Utilitários de UI
// =============================================================================

const inputCls =
  "h-11 w-full rounded-xl border border-dark-mid/25 bg-white px-4 text-sm text-dark " +
  "placeholder:text-dark-mid/50 focus:outline-none focus:ring-2 focus:ring-pink " +
  "focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed transition-colors";

const labelCls = "block text-sm font-medium text-dark mb-1.5";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="flex items-center gap-1 text-xs text-red-500 mt-1" role="alert">
      <AlertCircle className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

function StepBar({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-1 mb-8" aria-label="Progresso do cadastro">
      {[1, 2, 3, 4, 5, 6].map((s) => (
        <div
          key={s}
          className={cn(
            "h-1.5 flex-1 rounded-full transition-all duration-300",
            s < current
              ? "bg-pink"
              : s === current
              ? "bg-pink/60"
              : "bg-dark-mid/15"
          )}
        />
      ))}
    </div>
  );
}

function formatBRL(v: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(v);
}

function calcSaving(base: number, discount: number, months: number) {
  return Math.round((base - discount) * months * 100) / 100;
}

// Máscara simples de CPF: 000.000.000-00
function maskCpf(v: string) {
  const n = v.replace(/\D/g, "").slice(0, 11);
  if (n.length <= 3) return n;
  if (n.length <= 6) return `${n.slice(0, 3)}.${n.slice(3)}`;
  if (n.length <= 9) return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6)}`;
  return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6, 9)}-${n.slice(9)}`;
}

function maskPhone(v: string) {
  const n = v.replace(/\D/g, "").slice(0, 11);
  if (n.length <= 2) return `(${n}`;
  if (n.length <= 6) return `(${n.slice(0, 2)}) ${n.slice(2)}`;
  if (n.length <= 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
}

function maskCep(v: string) {
  const n = v.replace(/\D/g, "").slice(0, 8);
  if (n.length <= 5) return n;
  return `${n.slice(0, 5)}-${n.slice(5)}`;
}

// =============================================================================
// Aba Tapete — lista de espera
// =============================================================================

const tapeteSchema = z.object({
  nome: z.string().min(2, "Nome é obrigatório"),
  email: z.string().email("E-mail inválido"),
});

function TapeteTab() {
  const [isPending, startTransition] = useTransition();
  const [success, setSuccess] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ nome: string; email: string }>({ resolver: zodResolver(tapeteSchema) });

  function onSubmit(data: { nome: string; email: string }) {
    setServerError(null);
    startTransition(async () => {
      const res = await cadastrarLeadTapete(data.nome, data.email);
      if (res.success) {
        setSuccess(true);
      } else {
        setServerError(res.error ?? null);
      }
    });
  }

  if (success) {
    return (
      <div className="text-center py-8 space-y-4" role="status" aria-live="polite">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green/10">
          <CheckCircle2 className="h-7 w-7 text-green" aria-hidden="true" />
        </div>
        <h2 className="font-heading text-xl font-semibold text-dark">
          Você está na lista!
        </h2>
        <p className="text-sm text-dark-mid max-w-xs mx-auto">
          Avisaremos assim que os tapetes higiênicos estiverem disponíveis.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="font-heading text-xl font-semibold text-dark mb-1">
        Tapetes Higiênicos
      </h2>
      <p className="text-sm text-dark-mid mb-6">
        Em breve! Deixe seu e-mail para ser o primeiro a saber.
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="space-y-4"
      >
        <div>
          <label htmlFor="tapete-nome" className={labelCls}>
            Nome
          </label>
          <input
            id="tapete-nome"
            type="text"
            autoComplete="name"
            disabled={isPending}
            className={cn(inputCls, errors.nome && "border-red-400 focus:ring-red-400")}
            {...register("nome")}
          />
          <FieldError message={errors.nome?.message as string | undefined} />
        </div>

        <div>
          <label htmlFor="tapete-email" className={labelCls}>
            E-mail
          </label>
          <input
            id="tapete-email"
            type="email"
            autoComplete="email"
            disabled={isPending}
            className={cn(inputCls, errors.email && "border-red-400 focus:ring-red-400")}
            {...register("email")}
          />
          <FieldError message={errors.email?.message as string | undefined} />
        </div>

        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
            {serverError}
          </div>
        )}

        <Button type="submit" size="lg" disabled={isPending} className="w-full">
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Enviando…
            </>
          ) : (
            "Entrar na lista de espera"
          )}
        </Button>
      </form>
    </div>
  );
}

// =============================================================================
// Aba Box — multi-step
// =============================================================================

function BoxTab() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [planos, setPlanos] = useState<PlanoRow[]>([]);
  const [loadingPlanos, setLoadingPlanos] = useState(true);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [valorFrete, setValorFrete] = useState(0);
  const [freteGratis, setFreteGratis] = useState(false);
  const freteCalculado = useRef(false);
  const [criandoConta, setCriandoConta] = useState(false);
  const [preCadastroErro, setPreCadastroErro] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      periodicidade: "mensal",
      upsellTapete: false,
    },
  });

  const periodicidade = watch("periodicidade") as Periodicidade;
  const planoSlug = watch("planoSlug");
  const selectedPlano = planos.find((p) => p.slug === planoSlug) ?? null;
  const estadoValue = watch("estado");

  useEffect(() => {
    if (estadoValue && estadoValue.length === 2) {
      const frete = calcularFreteBox(estadoValue);
      setValorFrete(frete.valor);
      setFreteGratis(frete.gratis);
      freteCalculado.current = true;
    }
  }, [estadoValue]);

  // ── Busca planos no Supabase ─────────────────────────────────────────────
  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("planos")
      .select("*")
      .eq("tipo", "box")
      .eq("ativo", true)
      .order("ordem")
      .then(({ data }) => {
        setPlanos((data ?? []) as PlanoRow[]);
        setLoadingPlanos(false);
      });
  }, []);

  // ── ViaCEP ────────────────────────────────────────────────────────────────
  async function buscarCep(cep: string) {
    const clean = cep.replace(/\D/g, "");
    if (clean.length !== 8) return;
    setBuscandoCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const data = await res.json();
      if (!data.erro) {
        if (data.logradouro) setValue("rua", data.logradouro, { shouldValidate: true });
        if (data.bairro) setValue("bairro", data.bairro, { shouldValidate: true });
        if (data.localidade) setValue("cidade", data.localidade, { shouldValidate: true });
        if (data.uf) setValue("estado", data.uf, { shouldValidate: true });
      }
    } catch {
      // Falha silenciosa — usuário pode preencher manualmente
    } finally {
      setBuscandoCep(false);
    }
  }

  // ── Avança para próximo step ──────────────────────────────────────────────
  async function next() {
    const fields = STEP_FIELDS[step] ?? [];
    const valid = fields.length === 0 || (await trigger(fields));
    if (valid) setStep((s) => Math.min(s + 1, 6));
  }

  function back() {
    setStep((s) => Math.max(s - 1, 1));
  }

  // ── Step 5: pré-cadastro — verifica CPF e cria conta ─────────────────────
  async function nextStep5() {
    const fields = STEP_FIELDS[5] as (keyof FormData)[];
    const valid = await trigger(fields);
    if (!valid) return;

    setPreCadastroErro(null);
    setCriandoConta(true);

    try {
      const v = getValues();
      const res = await fetch("/api/pre-cadastro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomeCompleto: v.nomeCompleto,
          cpf: v.cpf.replace(/\D/g, ""),
          email: v.email,
          telefone: v.telefone.replace(/\D/g, ""),
        }),
      });

      const json = (await res.json()) as {
        tokenHash?: string;
        cpfExists?: boolean;
        emailExists?: boolean;
        error?: string;
      };

      if (!res.ok) {
        if (json.cpfExists) {
          setPreCadastroErro("CPF_EXISTS");
        } else if (json.emailExists) {
          setPreCadastroErro("EMAIL_EXISTS");
        } else {
          setPreCadastroErro(json.error ?? "Erro ao criar conta. Tente novamente.");
        }
        return;
      }

      // Estabelece sessão via magic link (sem expor senha ao usuário)
      const supabase = createClient();
      const { error: otpErr } = await supabase.auth.verifyOtp({
        token_hash: json.tokenHash!,
        type: "magiclink",
      });

      if (otpErr) {
        setPreCadastroErro("Erro ao autenticar. Tente novamente.");
        return;
      }

      setStep((s) => Math.min(s + 1, 6));
    } catch {
      setPreCadastroErro("Erro de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setCriandoConta(false);
    }
  }

  // ── Submit final ──────────────────────────────────────────────────────────
  async function onSubmit(data: FormData) {
    setServerError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/mp/criar-assinatura", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, valorFrete }),
      });

      const json = (await res.json()) as {
        init_point?: string;
        error?: string;
      };

      if (!res.ok || !json.init_point) {
        setServerError(
          json.error ?? "Erro ao processar assinatura. Tente novamente."
        );
        setSubmitting(false);
        return;
      }

      // Redireciona para o checkout do MP
      window.location.href = json.init_point;
    } catch {
      setServerError("Erro de conexão. Verifique sua internet e tente novamente.");
      setSubmitting(false);
    }
  }

  // ── Helpers de preço por periodicidade ───────────────────────────────────
  function precoPlano(plano: PlanoRow, peri: Periodicidade): number | null {
    if (peri === "semestral") return plano.preco_semestral;
    if (peri === "anual") return plano.preco_anual;
    return plano.preco_mensal;
  }

  // ============================================================
  // Render por step
  // ============================================================

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <StepBar current={step} />

      {/* ── Step 1: Nome e gênero do pet ─────────────────────────────── */}
      {step === 1 && (
        <section aria-label="Dados do pet" className="space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Dog className="h-4 w-4 text-pink" aria-hidden="true" />
              <h2 className="font-heading text-xl font-semibold text-dark">
                Fale sobre seu cão
              </h2>
            </div>
            <p className="text-sm text-dark-mid">
              Vamos personalizar a box para o seu melhor amigo!
            </p>
          </div>

          <div>
            <label htmlFor="petNome" className={labelCls}>
              Nome do cão
            </label>
            <input
              id="petNome"
              type="text"
              placeholder="Ex: Thor, Mel, Luna…"
              autoComplete="off"
              className={cn(
                inputCls,
                errors.petNome && "border-red-400 focus:ring-red-400"
              )}
              {...register("petNome")}
            />
            <FieldError message={errors.petNome?.message} />
          </div>

          <div>
            <p className={labelCls}>Gênero</p>
            <div className="grid grid-cols-2 gap-3">
              {(["macho", "femea"] as Genero[]).map((g) => (
                <label
                  key={g}
                  className={cn(
                    "flex items-center justify-center gap-2 h-12 rounded-xl border-2 cursor-pointer",
                    "text-sm font-medium transition-all duration-200",
                    watch("petGenero") === g
                      ? "border-pink bg-pink/5 text-pink"
                      : "border-dark-mid/20 text-dark-mid hover:border-pink/50"
                  )}
                >
                  <input
                    type="radio"
                    value={g}
                    className="sr-only"
                    {...register("petGenero")}
                  />
                  {g === "macho" ? "♂ Macho" : "♀ Fêmea"}
                </label>
              ))}
            </div>
            <FieldError message={errors.petGenero?.message} />
          </div>

          <Button type="button" size="lg" className="w-full" onClick={next}>
            Continuar
            <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
          </Button>
        </section>
      )}

      {/* ── Step 2: Porte ────────────────────────────────────────────── */}
      {step === 2 && (
        <section aria-label="Porte do pet" className="space-y-5">
          <div>
            <h2 className="font-heading text-xl font-semibold text-dark mb-1">
              Qual o porte de {watch("petNome") || "seu cão"}?
            </h2>
            <p className="text-sm text-dark-mid">
              Selecionamos os produtos pelo tamanho certo.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {(Object.keys(PORTE_LABELS) as Porte[]).map((porte) => (
              <label
                key={porte}
                className={cn(
                  "flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 cursor-pointer transition-all duration-200",
                  watch("petPorte") === porte
                    ? "border-pink bg-pink/5"
                    : "border-dark-mid/20 hover:border-pink/50"
                )}
              >
                <input
                  type="radio"
                  value={porte}
                  className="sr-only"
                  {...register("petPorte")}
                />
                <span
                  className={cn(
                    "w-4 h-4 rounded-full border-2 flex-shrink-0 transition-all",
                    watch("petPorte") === porte
                      ? "border-pink bg-pink"
                      : "border-dark-mid/40"
                  )}
                />
                <span className="text-sm font-medium text-dark">
                  {PORTE_LABELS[porte]}
                </span>
              </label>
            ))}
          </div>

          <FieldError message={errors.petPorte?.message} />

          <NavButtons onBack={back} onNext={next} />
        </section>
      )}

      {/* ── Step 3: Plano + periodicidade ────────────────────────────── */}
      {step === 3 && (
        <section aria-label="Escolha o plano" className="space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Package className="h-4 w-4 text-pink" aria-hidden="true" />
              <h2 className="font-heading text-xl font-semibold text-dark">
                Escolha seu plano
              </h2>
            </div>
          </div>

          {/* Toggle periodicidade */}
          <div className="flex rounded-xl border border-dark-mid/20 overflow-hidden">
            {(["mensal", "semestral", "anual"] as Periodicidade[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setValue("periodicidade", p)}
                className={cn(
                  "flex-1 py-2.5 text-sm font-medium transition-colors",
                  periodicidade === p
                    ? "bg-pink text-white"
                    : "text-dark-mid hover:bg-dark-mid/5"
                )}
              >
                {PERI_LABELS[p]}
              </button>
            ))}
          </div>

          {/* Badge de fidelidade */}
          <div
            className={cn(
              "flex items-start gap-2 rounded-xl px-4 py-3",
              FIDELIDADE_INFO[periodicidade].badgeColor
            )}
          >
            <Shield className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">
                {FIDELIDADE_INFO[periodicidade].badge}
              </p>
              <p className="text-xs mt-0.5">
                {FIDELIDADE_INFO[periodicidade].detalhe}
              </p>
            </div>
          </div>

          {(periodicidade === "semestral" || periodicidade === "anual") && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-700">
              <Info className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
              Cancelamento antecipado sujeito a multa de 50% dos meses restantes
              de fidelidade.
            </div>
          )}

          {/* Cards de planos */}
          {loadingPlanos ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-pink" />
            </div>
          ) : (
            <div className="space-y-3">
              {planos.map((plano) => {
                const preco = precoPlano(plano, periodicidade);
                if (!preco) return null;

                const economiaTotal =
                  periodicidade === "semestral" && plano.preco_mensal
                    ? calcSaving(plano.preco_mensal, plano.preco_semestral!, 6)
                    : periodicidade === "anual" && plano.preco_mensal
                    ? calcSaving(plano.preco_mensal, plano.preco_anual!, 12)
                    : 0;

                const isSelected = planoSlug === plano.slug;

                return (
                  <label
                    key={plano.id}
                    className={cn(
                      "block rounded-2xl border-2 p-4 cursor-pointer transition-all duration-200",
                      isSelected
                        ? "border-pink bg-pink/5"
                        : "border-dark-mid/20 hover:border-pink/40"
                    )}
                  >
                    <input
                      type="radio"
                      value={plano.slug}
                      className="sr-only"
                      {...register("planoSlug")}
                    />

                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <span className="font-heading text-base font-semibold text-dark">
                          {plano.nome}
                        </span>
                        {economiaTotal > 0 && (
                          <span className="ml-2 text-xs font-semibold text-white bg-green px-2 py-0.5 rounded-full">
                            Economize {formatBRL(economiaTotal)}
                          </span>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="text-lg font-bold text-dark">
                          {formatBRL(preco)}
                        </span>
                        <span className="text-xs text-dark-mid">/mês</span>
                      </div>
                    </div>

                    {plano.descricao && (
                      <p className="text-xs text-dark-mid mb-2">{plano.descricao}</p>
                    )}

                    <ul className="space-y-1">
                      {(plano.features as string[]).map((f, i) => (
                        <li
                          key={i}
                          className="flex items-center gap-1.5 text-xs text-dark-mid"
                        >
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-green flex-shrink-0"
                            aria-hidden="true"
                          />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </label>
                );
              })}
            </div>
          )}

          <FieldError message={errors.planoSlug?.message} />
          <NavButtons onBack={back} onNext={next} />
        </section>
      )}

      {/* ── Step 4: Upsell tapete ─────────────────────────────────────── */}
      {step === 4 && (
        <section aria-label="Tapete higiênico" className="space-y-5">
          <h2 className="font-heading text-xl font-semibold text-dark">
            Adicionar tapetes higiênicos?
          </h2>
          <p className="text-sm text-dark-mid">
            Complemento perfeito para a sua rotina de limpeza. Em breve disponível!
          </p>

          <div className="rounded-2xl border-2 border-dashed border-dark-mid/20 p-6 text-center">
            <Package className="h-10 w-10 text-dark-mid/30 mx-auto mb-3" aria-hidden="true" />
            <p className="text-sm font-medium text-dark-mid">Em breve</p>
            <p className="text-xs text-dark-mid/60 mt-1">
              Tapetes higiênicos serão adicionados em breve ao catálogo.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Button type="button" size="lg" variant="outline" className="w-full" onClick={next}>
              Pular esta etapa
              <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
            </Button>
            <button
              type="button"
              className="text-sm text-dark-mid hover:text-dark transition-colors"
              onClick={back}
            >
              ← Voltar
            </button>
          </div>
        </section>
      )}

      {/* ── Step 5: Dados pessoais + endereço ───────────────────────── */}
      {step === 5 && (
        <section aria-label="Dados pessoais e endereço" className="space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <User className="h-4 w-4 text-pink" aria-hidden="true" />
              <h2 className="font-heading text-xl font-semibold text-dark">
                Seus dados
              </h2>
            </div>
            <p className="text-sm text-dark-mid">
              Necessários para o contrato e entrega da box.
            </p>
          </div>

          {/* Dados pessoais */}
          <div className="space-y-3">
            <div>
              <label htmlFor="nomeCompleto" className={labelCls}>
                Nome completo
              </label>
              <input
                id="nomeCompleto"
                type="text"
                autoComplete="name"
                className={cn(
                  inputCls,
                  errors.nomeCompleto && "border-red-400 focus:ring-red-400"
                )}
                {...register("nomeCompleto")}
              />
              <FieldError message={errors.nomeCompleto?.message} />
            </div>

            <div>
              <label htmlFor="email" className={labelCls}>
                E-mail
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="seu@email.com"
                className={cn(
                  inputCls,
                  errors.email && "border-red-400 focus:ring-red-400"
                )}
                {...register("email")}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cpf" className={labelCls}>
                  CPF
                </label>
                <input
                  id="cpf"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="000.000.000-00"
                  className={cn(
                    inputCls,
                    errors.cpf && "border-red-400 focus:ring-red-400"
                  )}
                  {...register("cpf", {
                    onChange: (e) => {
                      e.target.value = maskCpf(e.target.value);
                    },
                  })}
                />
                <FieldError message={errors.cpf?.message} />
              </div>
              <div>
                <label htmlFor="telefone" className={labelCls}>
                  Telefone / WhatsApp
                </label>
                <input
                  id="telefone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="(11) 99999-9999"
                  className={cn(
                    inputCls,
                    errors.telefone && "border-red-400 focus:ring-red-400"
                  )}
                  {...register("telefone", {
                    onChange: (e) => {
                      e.target.value = maskPhone(e.target.value);
                    },
                  })}
                />
                <FieldError message={errors.telefone?.message} />
              </div>
            </div>
          </div>

          {/* Endereço */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-pink" aria-hidden="true" />
              <p className="text-sm font-semibold text-dark">Endereço de entrega</p>
            </div>

            <div>
              <label htmlFor="cep" className={labelCls}>
                CEP
              </label>
              <div className="relative">
                <input
                  id="cep"
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="00000-000"
                  className={cn(
                    inputCls,
                    errors.cep && "border-red-400 focus:ring-red-400"
                  )}
                  {...register("cep", {
                    onChange: (e) => {
                      e.target.value = maskCep(e.target.value);
                    },
                    onBlur: (e) => buscarCep(e.target.value),
                  })}
                />
                {buscandoCep && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-dark-mid" />
                )}
              </div>
              <FieldError message={errors.cep?.message} />
            </div>

            <div>
              <label htmlFor="rua" className={labelCls}>
                Rua / Logradouro
              </label>
              <input
                id="rua"
                type="text"
                autoComplete="street-address"
                className={cn(
                  inputCls,
                  errors.rua && "border-red-400 focus:ring-red-400"
                )}
                {...register("rua")}
              />
              <FieldError message={errors.rua?.message} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="numero" className={labelCls}>
                  Número
                </label>
                <input
                  id="numero"
                  type="text"
                  className={cn(
                    inputCls,
                    errors.numero && "border-red-400 focus:ring-red-400"
                  )}
                  {...register("numero")}
                />
                <FieldError message={errors.numero?.message} />
              </div>
              <div>
                <label htmlFor="complemento" className={labelCls}>
                  Complemento
                  <span className="text-dark-mid/50 font-normal"> (opcional)</span>
                </label>
                <input
                  id="complemento"
                  type="text"
                  placeholder="Apto, bloco…"
                  className={inputCls}
                  {...register("complemento")}
                />
              </div>
            </div>

            <div>
              <label htmlFor="bairro" className={labelCls}>
                Bairro
              </label>
              <input
                id="bairro"
                type="text"
                className={cn(
                  inputCls,
                  errors.bairro && "border-red-400 focus:ring-red-400"
                )}
                {...register("bairro")}
              />
              <FieldError message={errors.bairro?.message} />
            </div>

            <div className="grid grid-cols-[1fr_80px] gap-3">
              <div>
                <label htmlFor="cidade" className={labelCls}>
                  Cidade
                </label>
                <input
                  id="cidade"
                  type="text"
                  className={cn(
                    inputCls,
                    errors.cidade && "border-red-400 focus:ring-red-400"
                  )}
                  {...register("cidade")}
                />
                <FieldError message={errors.cidade?.message} />
              </div>
              <div>
                <label htmlFor="estado" className={labelCls}>
                  UF
                </label>
                <input
                  id="estado"
                  type="text"
                  maxLength={2}
                  placeholder="SP"
                  className={cn(
                    inputCls,
                    "uppercase",
                    errors.estado && "border-red-400 focus:ring-red-400"
                  )}
                  {...register("estado")}
                />
                <FieldError message={errors.estado?.message} />
              </div>
            </div>
          </div>

          {freteCalculado.current && (
            <div
              className={cn(
                "flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium",
                freteGratis
                  ? "bg-green/10 text-green"
                  : "bg-dark-mid/5 text-dark-mid"
              )}
            >
              {freteGratis
                ? "🎉 Frete grátis para sua região!"
                : `🚚 Frete: R$ ${valorFrete.toFixed(2).replace(".", ",")}`}
            </div>
          )}

          {/* Erros de pré-cadastro */}
          {preCadastroErro === "CPF_EXISTS" && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
              <p className="font-semibold mb-1">Você já tem uma conta.</p>
              <p className="mb-2">Faça login para continuar com o checkout.</p>
              <a
                href="/login?redirect=/assinar"
                className="inline-flex items-center gap-1 font-semibold text-pink underline"
              >
                Fazer login →
              </a>
            </div>
          )}
          {preCadastroErro === "EMAIL_EXISTS" && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
              <p className="font-semibold mb-1">E-mail já cadastrado.</p>
              <a
                href="/login?redirect=/assinar"
                className="font-semibold text-pink underline"
              >
                Fazer login →
              </a>
            </div>
          )}
          {preCadastroErro &&
            preCadastroErro !== "CPF_EXISTS" &&
            preCadastroErro !== "EMAIL_EXISTS" && (
              <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                {preCadastroErro}
              </div>
            )}

          {/* Botão de criação de conta */}
          <div className="flex flex-col gap-3 pt-1">
            <Button
              type="button"
              size="lg"
              className="w-full"
              onClick={nextStep5}
              disabled={criandoConta}
            >
              {criandoConta ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Criando conta…
                </>
              ) : (
                <>
                  Continuar
                  <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
                </>
              )}
            </Button>
            <button
              type="button"
              onClick={back}
              className="text-sm text-dark-mid hover:text-dark transition-colors"
            >
              ← Voltar
            </button>
          </div>
        </section>
      )}

      {/* ── Step 6: Resumo e confirmação ──────────────────────────────── */}
      {step === 6 && (
        <section aria-label="Resumo do pedido" className="space-y-5">
          <div>
            <h2 className="font-heading text-xl font-semibold text-dark mb-1">
              Confirme seu pedido
            </h2>
            <p className="text-sm text-dark-mid">
              Você será redirecionado para o Mercado Pago para inserir os dados
              do cartão.
            </p>
          </div>

          {/* Resumo */}
          <div className="rounded-2xl bg-cream p-5 space-y-3">
            <ResumoRow label="Cão" value={`${getValues("petNome")} (${PORTE_LABELS[getValues("petPorte") as Porte]})`} />
            <ResumoRow
              label="Plano"
              value={selectedPlano?.nome ?? getValues("planoSlug")}
            />
            <ResumoRow
              label="Periodicidade"
              value={PERI_LABELS[getValues("periodicidade") as Periodicidade]}
            />
            {selectedPlano && (
              <ResumoRow
                label="Valor/mês"
                value={formatBRL(
                  precoPlano(
                    selectedPlano,
                    getValues("periodicidade") as Periodicidade
                  ) ?? 0
                )}
              />
            )}
            <ResumoRow
              label="Frete"
              value={freteGratis ? "Grátis 🎉" : formatBRL(valorFrete)}
            />
            <ResumoRow
              label="Fidelidade"
              value={FIDELIDADE_INFO[getValues("periodicidade") as Periodicidade].badge}
            />
            <hr className="border-dark-mid/10" />
            <ResumoRow label="Nome" value={getValues("nomeCompleto")} />
            <ResumoRow label="E-mail" value={getValues("email")} />
            <ResumoRow
              label="Endereço"
              value={`${getValues("rua")}, ${getValues("numero")} – ${getValues("cidade")}/${getValues("estado")}`}
            />
          </div>

          {(getValues("periodicidade") === "semestral" ||
            getValues("periodicidade") === "anual") && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-700">
              <Info className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
              Cancelamento antecipado (antes do fim da fidelidade) sujeito a multa
              de 50% dos meses restantes. Sem multa após o período.
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
              {serverError}
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            disabled={submitting}
            className="w-full"
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processando…
              </>
            ) : (
              <>
                Ir para o pagamento
                <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>

          <button
            type="button"
            onClick={back}
            disabled={submitting}
            className="w-full text-sm text-dark-mid hover:text-dark transition-colors py-1"
          >
            ← Voltar e revisar
          </button>
        </section>
      )}
    </form>
  );
}

// Sub-componentes do BoxTab

function NavButtons({
  onBack,
  onNext,
}: {
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 pt-1">
      <Button type="button" size="lg" className="w-full" onClick={onNext}>
        Continuar
        <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
      </Button>
      <button
        type="button"
        onClick={onBack}
        className="text-sm text-dark-mid hover:text-dark transition-colors"
      >
        ← Voltar
      </button>
    </div>
  );
}

function ResumoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-dark-mid flex-shrink-0">{label}</span>
      <span className="font-medium text-dark text-right">{value}</span>
    </div>
  );
}

// =============================================================================
// Página principal
// =============================================================================

type Tab = "box" | "tapete";

export default function AssinarPage() {
  const [tab, setTab] = useState<Tab>("box");

  return (
    <div className="min-h-screen bg-cream py-10 px-4">
      <div className="w-full max-w-[520px] mx-auto">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" aria-label="Animado Pets">
            <span className="font-heading text-[1.8rem] font-semibold text-dark leading-none">
              Animado <span className="text-pink">Pets</span>
            </span>
          </Link>
        </div>

        {/* Tabs */}
        <div
          className="flex rounded-2xl border border-dark-mid/20 overflow-hidden mb-6"
          role="tablist"
          aria-label="Tipo de assinatura"
        >
          {(["box", "tapete"] as Tab[]).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              type="button"
              onClick={() => setTab(t)}
              className={cn(
                "flex-1 py-3 text-sm font-semibold transition-colors",
                tab === t
                  ? "bg-pink text-white"
                  : "text-dark-mid hover:bg-dark-mid/5"
              )}
            >
              {t === "box" ? "🐾 Box para cão" : "🧻 Tapetes Higiênicos"}
            </button>
          ))}
        </div>

        {/* Card */}
        <div
          className="bg-white rounded-3xl shadow-[0_16px_48px_rgba(255,29,142,.18)] p-8"
          role="tabpanel"
          aria-label={tab === "box" ? "Box para cão" : "Tapetes Higiênicos"}
        >
          {tab === "box" ? <BoxTab /> : <TapeteTab />}
        </div>

        <p className="text-center text-xs text-dark-mid/50 mt-6">
          Pagamento seguro via{" "}
          <span className="font-medium">Mercado Pago</span>.
          Seus dados estão protegidos.
        </p>
      </div>
    </div>
  );
}
