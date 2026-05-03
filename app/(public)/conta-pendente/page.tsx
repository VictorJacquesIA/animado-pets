"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Mail, Loader2, RefreshCw, AlertCircle } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { reenviarEmailFinalizacao } from "@/app/actions/email-finalizacao";
import { Button } from "@/components/ui/button";

export default function ContaPendentePage() {
  const [email, setEmail] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackType, setFeedbackType] = useState<"success" | "error">("success");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  function handleReenviar() {
    setFeedback(null);
    startTransition(async () => {
      const res = await reenviarEmailFinalizacao();
      if (res.success) {
        setFeedbackType("success");
        setFeedback(res.message ?? "E-mail reenviado!");
      } else {
        setFeedbackType("error");
        setFeedback(res.error ?? "Erro ao reenviar. Tente novamente.");
      }
    });
  }

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4">
      <div className="w-full max-w-[480px]">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" aria-label="Animado Pets">
            <span className="font-heading text-[1.8rem] font-semibold text-dark leading-none">
              Animado <span className="text-pink">Pets</span>
            </span>
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-[0_16px_48px_rgba(255,29,142,.18)] p-8 text-center">

          {/* Ícone */}
          <div className="flex justify-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-pink/10">
              <Mail className="h-8 w-8 text-pink" aria-hidden="true" />
            </div>
          </div>

          <h1 className="font-heading text-xl font-semibold text-dark mb-2">
            Verifique seu e-mail
          </h1>

          <p className="text-sm text-dark-mid mb-4">
            Para acessar sua conta, você precisa criar sua senha primeiro.
          </p>

          {email && (
            <div className="rounded-xl bg-cream px-4 py-3 mb-6">
              <p className="text-sm text-dark-mid">
                Enviamos um link para{" "}
                <span className="font-semibold text-dark">{email}</span>
              </p>
            </div>
          )}

          {/* Feedback */}
          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-sm font-medium mb-4 ${
                feedbackType === "success"
                  ? "bg-green/10 border border-green/20 text-green"
                  : "bg-red-50 border border-red-200 text-red-700"
              }`}
              role="alert"
            >
              {feedbackType === "error" && (
                <AlertCircle className="inline h-4 w-4 mr-1 flex-shrink-0" aria-hidden="true" />
              )}
              {feedback}
            </div>
          )}

          <div className="space-y-3">
            <Button
              type="button"
              size="lg"
              className="w-full"
              onClick={handleReenviar}
              disabled={isPending}
            >
              {isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Reenviando…</>
              ) : (
                <><RefreshCw className="mr-2 h-4 w-4" />Reenviar e-mail de ativação</>
              )}
            </Button>

            <Link
              href="/"
              className="block text-sm text-dark-mid hover:text-dark transition-colors py-1"
            >
              Voltar ao site
            </Link>
          </div>
        </div>

        <p className="text-center text-xs text-dark-mid/50 mt-6">
          Não encontrou o e-mail? Verifique a pasta de spam.
        </p>
      </div>
    </div>
  );
}
