"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Package, Calendar, Shield, ArrowRight, Loader2 } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AssinaturaRow, PlanoRow } from "@/types/database";

type AssinaturaComPlano = AssinaturaRow & { planos: PlanoRow };

function formatBRL(valor: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);
}

function formatData(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function proximoDia20(): Date {
  const hoje = new Date();
  const dia = hoje.getDate();
  let mes = hoje.getMonth();
  let ano = hoje.getFullYear();
  if (dia > 18) {
    mes += 1;
    if (mes > 11) { mes = 0; ano += 1; }
  }
  return new Date(ano, mes, 20);
}

const periLabel: Record<string, string> = {
  mensal: "Mensal",
  semestral: "Semestral",
  anual: "Anual",
};

// ---------------------------------------------------------------------------

export default function AssinaturaSucessoPage() {
  const searchParams = useSearchParams();
  const [assinatura, setAssinatura] = useState<AssinaturaComPlano | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) { setLoading(false); return; }

      // Tenta encontrar pelo mp_subscription_id passado pelo MP no redirect
      // MP pode passar preapproval_id, subscription_id ou simplesmente nada
      const mpId =
        searchParams.get("preapproval_id") ??
        searchParams.get("subscription_id") ??
        null;

      let query = supabase
        .from("assinaturas")
        .select("*, planos(*)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1);

      if (mpId) {
        query = supabase
          .from("assinaturas")
          .select("*, planos(*)")
          .eq("user_id", user.id)
          .eq("mp_subscription_id", mpId)
          .limit(1);
      }

      const { data } = await query;
      if (data && data.length > 0) {
        setAssinatura(data[0] as AssinaturaComPlano);
      }
      setLoading(false);
    }
    load();
  }, [searchParams]);

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-pink" aria-label="Carregando" />
      </div>
    );
  }

  const dia20 = proximoDia20();
  const dataEntrega = dia20.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // ── Render ────────────────────────────────────────────────────────────────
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

        <div className="bg-white rounded-3xl shadow-[0_16px_48px_rgba(255,29,142,.18)] p-8">

          {/* Ícone de sucesso */}
          <div className="flex justify-center mb-6">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green/10">
              <CheckCircle2 className="h-10 w-10 text-green" aria-hidden="true" />
            </div>
          </div>

          <h1 className="font-heading text-2xl font-semibold text-dark text-center mb-2">
            Assinatura confirmada!
          </h1>
          <p className="text-sm text-dark-mid text-center mb-8">
            Bem-vindo(a) à família Animado Pets. Seu e-mail de confirmação está a caminho.
          </p>

          {/* Detalhes da assinatura */}
          {assinatura && (
            <div className="space-y-3 mb-8">

              <InfoRow
                icon={<Package className="h-4 w-4" />}
                label="Plano"
                value={`${assinatura.planos.nome} · ${periLabel[assinatura.periodicidade] ?? assinatura.periodicidade}`}
              />

              {assinatura.valor_por_envio && (
                <InfoRow
                  icon={<span className="text-xs font-bold">R$</span>}
                  label="Valor mensal"
                  value={formatBRL(assinatura.valor_por_envio)}
                />
              )}

              <InfoRow
                icon={<Calendar className="h-4 w-4" />}
                label="Previsão da 1ª entrega"
                value={`Início de ${dia20.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`}
              />

              {assinatura.data_fim_fidelidade && (
                <InfoRow
                  icon={<Shield className="h-4 w-4" />}
                  label="Fidelidade até"
                  value={formatData(assinatura.data_fim_fidelidade)}
                />
              )}

              {!assinatura.data_fim_fidelidade && (
                <InfoRow
                  icon={<Shield className="h-4 w-4" />}
                  label="Fidelidade"
                  value="Mensal — cancele quando quiser"
                />
              )}
            </div>
          )}

          {/* Aviso de multa apenas se há fidelidade */}
          {assinatura?.data_fim_fidelidade && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-700 mb-6">
              Cancelamento antecipado antes de{" "}
              <strong>{formatData(assinatura.data_fim_fidelidade)}</strong>{" "}
              está sujeito a multa de 50% dos meses restantes.
            </div>
          )}

          <Button asChild size="lg" className="w-full">
            <Link href="/dashboard">
              Acessar minha conta
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {/* Processando (assinatura ainda em trial) */}
        {assinatura && assinatura.status === "trial" && (
          <p className="text-center text-xs text-dark-mid/60 mt-4">
            Processando pagamento… Você receberá um e-mail assim que for confirmado.
          </p>
        )}

        {!assinatura && (
          <p className="text-center text-xs text-dark-mid/60 mt-4">
            Se não receber o e-mail em alguns minutos, verifique a pasta de spam.
          </p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componente auxiliar
// ---------------------------------------------------------------------------

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-cream px-4 py-3">
      <span className={cn("mt-0.5 text-pink flex-shrink-0")}>{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-dark-mid mb-0.5">{label}</p>
        <p className="text-sm font-semibold text-dark">{value}</p>
      </div>
    </div>
  );
}
