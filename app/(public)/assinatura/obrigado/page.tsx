"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, Mail, Loader2, RefreshCw } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { reenviarEmailFinalizacao } from "@/app/actions/email-finalizacao";
import { Button } from "@/components/ui/button";

export default function AssinaturaObrigadoPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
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
        setFeedback(res.message ?? "E-mail reenviado!");
      } else {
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
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green/10">
              <CheckCircle2 className="h-10 w-10 text-green" aria-hidden="true" />
            </div>
          </div>

          <h1 className="font-heading text-2xl font-semibold text-dark mb-3">
            Pagamento confirmado! 🎉
          </h1>

          <p className="text-sm text-dark-mid mb-2">
            Sua assinatura Animado Pets está ativa.
          </p>

          {email && (
            <div className="flex items-center justify-center gap-2 mb-6">
              <Mail className="h-4 w-4 text-pink flex-shrink-0" aria-hidden="true" />
              <p className="text-sm text-dark-mid">
                Enviamos um e-mail para{" "}
                <span className="font-semibold text-dark">{email}</span>{" "}
                para você criar sua senha e acessar sua conta.
              </p>
            </div>
          )}

          {!email && (
            <p className="text-sm text-dark-mid mb-6">
              Verifique seu e-mail para criar sua senha e acessar sua conta.
            </p>
          )}

          {/* Feedback do reenvio */}
          {feedback && (
            <div className="rounded-xl bg-green/10 border border-green/20 px-4 py-3 text-sm text-green font-medium mb-4">
              {feedback}
            </div>
          )}

          <div className="space-y-3">
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="w-full"
              onClick={handleReenviar}
              disabled={isPending}
            >
              {isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Reenviando…</>
              ) : (
                <><RefreshCw className="mr-2 h-4 w-4" />Reenviar e-mail</>
              )}
            </Button>

            <Link
              href="/"
              className="block text-sm text-dark-mid hover:text-dark transition-colors py-1"
            >
              Ir para o site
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
