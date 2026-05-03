"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { resetSenhaAction } from "@/app/actions/auth";

// ---------------------------------------------------------------------------
// Password strength (reutilizado do login)
// ---------------------------------------------------------------------------

function calcStrength(senha: string): 0 | 1 | 2 | 3 {
  if (!senha) return 0;
  let met = 0;
  if (senha.length >= 8) met++;
  if (/[A-Z]/.test(senha)) met++;
  if (/[0-9]/.test(senha)) met++;
  if (/[!@#$%^&*()\-_=+\[\]{};':"\\|,.<>/?`~]/.test(senha)) met++;
  if (met <= 1) return 1;
  if (met <= 3) return 2;
  return 3;
}

function PasswordStrength({ senha }: { senha: string }) {
  const strength = calcStrength(senha);
  if (!senha) return null;
  const labels = ["", "Fraca", "Média", "Forte"];
  const colors = ["", "bg-red-400", "bg-yellow", "bg-green"];
  const textColors = ["", "text-red-500", "text-yellow-600", "text-green"];
  return (
    <div className="mt-2 space-y-1" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3].map((bar) => (
          <div
            key={bar}
            className={cn(
              "h-1 flex-1 rounded-full transition-all duration-300",
              bar <= strength ? colors[strength] : "bg-dark-mid/15"
            )}
          />
        ))}
      </div>
      <p className={cn("text-xs font-medium", textColors[strength])}>
        Senha {labels[strength]}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const schema = z
  .object({
    senha: z
      .string()
      .min(8, "Mínimo de 8 caracteres")
      .refine((v) => /[A-Z]/.test(v), "Precisa ter pelo menos 1 letra maiúscula")
      .refine((v) => /[0-9]/.test(v), "Precisa ter pelo menos 1 número")
      .refine(
        (v) => /[!@#$%^&*()\-_=+\[\]{};':"\\|,.<>/?`~]/.test(v),
        "Precisa ter pelo menos 1 caractere especial"
      ),
    confirmar: z.string().min(1, "Confirme a senha"),
  })
  .refine((d) => d.senha === d.confirmar, {
    message: "As senhas não coincidem",
    path: ["confirmar"],
  });

type FormData = z.infer<typeof schema>;

const inputCls =
  "h-11 w-full rounded-xl border border-dark-mid/25 bg-white px-4 text-sm text-dark placeholder:text-dark-mid/50 " +
  "focus:outline-none focus:ring-2 focus:ring-pink focus:border-transparent " +
  "disabled:opacity-50 disabled:cursor-not-allowed transition-colors";

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ResetSenhaPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [showSenha, setShowSenha] = useState(false);
  const [showConfirmar, setShowConfirmar] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const senhaValue = watch("senha") ?? "";

  function onSubmit(data: FormData) {
    setServerError(null);
    startTransition(async () => {
      const result = await resetSenhaAction(data.senha);
      if (!result.success) {
        setServerError(result.error);
      } else {
        setSuccess(true);
        setTimeout(() => router.push("/dashboard"), 2000);
      }
    });
  }

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4">
      <div className="w-full max-w-[440px]">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" aria-label="Voltar para a página inicial">
            <span className="font-heading text-[1.8rem] font-semibold text-dark leading-none">
              Animado <span className="text-pink">Pets</span>
            </span>
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-[0_16px_48px_rgba(255,29,142,.18)] p-8">

          {success ? (
            <div className="text-center py-4 space-y-4" role="status" aria-live="polite">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green/10 mb-2">
                <CheckCircle2 className="h-7 w-7 text-green" aria-hidden="true" />
              </div>
              <h1 className="font-heading text-xl font-semibold text-dark">
                Senha atualizada!
              </h1>
              <p className="text-sm text-dark-mid">
                Sua nova senha foi salva. Redirecionando para o painel…
              </p>
            </div>
          ) : (
            <>
              <h1 className="font-heading text-2xl font-semibold text-dark mb-2">
                Nova senha
              </h1>
              <p className="text-sm text-dark-mid mb-6">
                Escolha uma senha forte para proteger sua conta.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">

                {/* Senha */}
                <div className="space-y-1.5">
                  <label htmlFor="reset-senha" className="block text-sm font-medium text-dark">
                    Nova senha
                  </label>
                  <div className="relative">
                    <input
                      id="reset-senha"
                      type={showSenha ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Crie uma senha forte"
                      disabled={isPending}
                      className={cn(
                        inputCls,
                        "pr-11",
                        errors.senha && "border-red-400 focus:ring-red-400"
                      )}
                      {...register("senha")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSenha((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-mid hover:text-dark transition-colors"
                      aria-label={showSenha ? "Ocultar senha" : "Mostrar senha"}
                    >
                      {showSenha ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  <PasswordStrength senha={senhaValue} />
                  {errors.senha && (
                    <p className="flex items-center gap-1 text-xs text-red-500" role="alert">
                      <AlertCircle className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
                      {errors.senha.message}
                    </p>
                  )}
                </div>

                {/* Confirmar */}
                <div className="space-y-1.5">
                  <label htmlFor="reset-confirmar" className="block text-sm font-medium text-dark">
                    Confirmar nova senha
                  </label>
                  <div className="relative">
                    <input
                      id="reset-confirmar"
                      type={showConfirmar ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Repita a senha"
                      disabled={isPending}
                      className={cn(
                        inputCls,
                        "pr-11",
                        errors.confirmar && "border-red-400 focus:ring-red-400"
                      )}
                      {...register("confirmar")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmar((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-mid hover:text-dark transition-colors"
                      aria-label={showConfirmar ? "Ocultar confirmação" : "Mostrar confirmação"}
                    >
                      {showConfirmar ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  {errors.confirmar && (
                    <p className="flex items-center gap-1 text-xs text-red-500" role="alert">
                      <AlertCircle className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
                      {errors.confirmar.message}
                    </p>
                  )}
                </div>

                {serverError && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
                  >
                    <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    {serverError}
                  </div>
                )}

                <Button
                  type="submit"
                  size="lg"
                  disabled={isPending}
                  className="w-full"
                >
                  {isPending ? "Salvando…" : "Salvar nova senha"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
