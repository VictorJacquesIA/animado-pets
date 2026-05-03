"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, AlertCircle, Loader2, CheckCircle2, Eye, EyeOff } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { marcarContaAtiva } from "@/app/actions/email-finalizacao";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const schema = z
  .object({
    senha: z
      .string()
      .min(8, "Mínimo de 8 caracteres")
      .regex(/[A-Z]/, "Deve conter ao menos uma letra maiúscula")
      .regex(/[0-9]/, "Deve conter ao menos um número"),
    confirmar: z.string().min(1, "Confirme sua senha"),
  })
  .refine((d) => d.senha === d.confirmar, {
    message: "As senhas não coincidem",
    path: ["confirmar"],
  });

type FormData = z.infer<typeof schema>;

const inputCls =
  "h-11 w-full rounded-xl border border-dark-mid/25 bg-white px-4 pr-10 text-sm text-dark " +
  "placeholder:text-dark-mid/50 focus:outline-none focus:ring-2 focus:ring-pink " +
  "focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed";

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

function PasswordInput({
  id,
  placeholder,
  disabled,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registration,
  error,
}: {
  id: string;
  placeholder?: string;
  disabled?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registration: any;
  error?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        placeholder={placeholder}
        disabled={disabled}
        className={cn(inputCls, error && "border-red-400 focus:ring-red-400")}
        {...registration}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-mid/50 hover:text-dark-mid"
        tabIndex={-1}
        aria-label={show ? "Ocultar senha" : "Mostrar senha"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export default function FinalizarCadastroPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  function onSubmit(data: FormData) {
    setServerError(null);
    startTransition(async () => {
      const supabase = createClient();

      const { error: updateError } = await supabase.auth.updateUser({
        password: data.senha,
      });

      if (updateError) {
        setServerError(
          updateError.message.includes("token")
            ? "Link expirado ou inválido. Solicite um novo e-mail abaixo."
            : "Erro ao criar senha. Tente novamente."
        );
        return;
      }

      const result = await marcarContaAtiva();
      if (!result.success) {
        setServerError(result.error ?? "Erro ao ativar conta.");
        return;
      }

      setSuccess(true);
      setTimeout(() => router.push("/dashboard"), 1500);
    });
  }

  // ── Sucesso ────────────────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center p-4">
        <div className="w-full max-w-[440px] bg-white rounded-3xl shadow-[0_16px_48px_rgba(255,29,142,.18)] p-8 text-center">
          <div className="flex justify-center mb-4">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green/10">
              <CheckCircle2 className="h-8 w-8 text-green" />
            </div>
          </div>
          <h1 className="font-heading text-xl font-semibold text-dark mb-2">
            Senha criada com sucesso!
          </h1>
          <p className="text-sm text-dark-mid">Redirecionando para sua conta…</p>
        </div>
      </div>
    );
  }

  // ── Formulário ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4">
      <div className="w-full max-w-[440px]">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" aria-label="Animado Pets">
            <span className="font-heading text-[1.8rem] font-semibold text-dark leading-none">
              Animado <span className="text-pink">Pets</span>
            </span>
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-[0_16px_48px_rgba(255,29,142,.18)] p-8">

          <div className="flex items-center gap-2 mb-1">
            <KeyRound className="h-5 w-5 text-pink" aria-hidden="true" />
            <h1 className="font-heading text-xl font-semibold text-dark">
              Crie sua senha
            </h1>
          </div>
          <p className="text-sm text-dark-mid mb-6">
            Defina uma senha segura para acessar sua conta Animado Pets.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div>
              <label htmlFor="senha" className={labelCls}>
                Nova senha
              </label>
              <PasswordInput
                id="senha"
                placeholder="Mínimo 8 caracteres"
                disabled={isPending}
                registration={register("senha")}
                error={errors.senha?.message}
              />
              <FieldError message={errors.senha?.message} />
            </div>

            <div>
              <label htmlFor="confirmar" className={labelCls}>
                Confirmar senha
              </label>
              <PasswordInput
                id="confirmar"
                disabled={isPending}
                registration={register("confirmar")}
                error={errors.confirmar?.message}
              />
              <FieldError message={errors.confirmar?.message} />
            </div>

            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
              >
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p>{serverError}</p>
                  {serverError.includes("expirado") && (
                    <Link
                      href="/conta-pendente"
                      className="underline font-medium mt-1 inline-block"
                    >
                      Solicitar novo e-mail
                    </Link>
                  )}
                </div>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={isPending}>
              {isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Salvando…</>
              ) : (
                "Criar senha e acessar conta"
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
