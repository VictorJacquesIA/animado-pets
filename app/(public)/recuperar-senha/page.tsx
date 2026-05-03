"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, AlertCircle, CheckCircle2 } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { recuperarSenhaAction } from "@/app/actions/auth";

const schema = z.object({
  email: z.string().email("Informe um e-mail válido"),
});
type FormData = z.infer<typeof schema>;

const inputCls =
  "h-11 w-full rounded-xl border border-dark-mid/25 bg-white px-4 text-sm text-dark placeholder:text-dark-mid/50 " +
  "focus:outline-none focus:ring-2 focus:ring-pink focus:border-transparent " +
  "disabled:opacity-50 disabled:cursor-not-allowed transition-colors";

export default function RecuperarSenhaPage() {
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  function onSubmit(data: FormData) {
    setServerError(null);
    startTransition(async () => {
      const result = await recuperarSenhaAction(data.email);
      if (!result.success) {
        setServerError(result.error);
      } else {
        setSuccess(true);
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

          {/* Voltar */}
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm text-dark-mid hover:text-dark mb-6 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar para o login
          </Link>

          {success ? (
            /* ---- Estado de sucesso ---- */
            <div className="text-center py-4 space-y-4" role="status" aria-live="polite">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green/10 mb-2">
                <CheckCircle2 className="h-7 w-7 text-green" aria-hidden="true" />
              </div>
              <h1 className="font-heading text-xl font-semibold text-dark">
                E-mail enviado!
              </h1>
              <p className="text-sm text-dark-mid leading-relaxed max-w-[320px] mx-auto">
                Enviamos um link de recuperação para{" "}
                <strong className="text-dark">{getValues("email")}</strong>.
                Verifique sua caixa de entrada (e a pasta de spam).
              </p>
              <p className="text-xs text-dark-mid/60">
                O link expira em 1 hora.
              </p>
              <Link
                href="/login"
                className="inline-block mt-2 text-sm text-pink font-medium hover:underline"
              >
                Voltar para o login
              </Link>
            </div>
          ) : (
            /* ---- Formulário ---- */
            <>
              <h1 className="font-heading text-2xl font-semibold text-dark mb-2">
                Recuperar senha
              </h1>
              <p className="text-sm text-dark-mid mb-6">
                Informe seu e-mail e enviaremos um link para criar uma nova senha.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="rec-email" className="block text-sm font-medium text-dark">
                    E-mail cadastrado
                  </label>
                  <input
                    id="rec-email"
                    type="email"
                    autoComplete="email"
                    placeholder="seu@email.com.br"
                    disabled={isPending}
                    className={cn(
                      inputCls,
                      errors.email && "border-red-400 focus:ring-red-400"
                    )}
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="flex items-center gap-1 text-xs text-red-500" role="alert">
                      <AlertCircle className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
                      {errors.email.message}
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
                  {isPending ? "Enviando…" : "Enviar link de recuperação"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
