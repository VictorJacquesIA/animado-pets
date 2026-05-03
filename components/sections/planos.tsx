"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useReveal } from "@/hooks/use-reveal";
import { calcSavings, cn, formatPrice } from "@/lib/utils";
import type { PlanoRow, PeriodicidadeEnum } from "@/types/database";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
const FRETE_STATES = ["RS", "SC", "PR"];

function freteLabel(userEstado: string | null | undefined): string | null {
  if (userEstado === undefined) return "Frete grátis para RS, SC e PR";
  if (userEstado !== null && FRETE_STATES.includes(userEstado)) return "Frete grátis";
  return null;
}

interface PlanosProps {
  planos: PlanoRow[];
  userEstado?: string | null;
}

const PERIODOS: { key: PeriodicidadeEnum; label: string }[] = [
  { key: "mensal", label: "Mensal" },
  { key: "semestral", label: "Semestral" },
  { key: "anual", label: "Anual" },
];

function getPrice(plano: PlanoRow, periodo: PeriodicidadeEnum): number | null {
  switch (periodo) {
    case "mensal":
      return plano.preco_mensal;
    case "semestral":
      return plano.preco_semestral;
    case "anual":
      return plano.preco_anual;
  }
}

function getSavingsLabel(
  plano: PlanoRow,
  periodo: PeriodicidadeEnum
): string | null {
  if (!plano.preco_mensal) return null;
  if (periodo === "semestral" && plano.preco_semestral) {
    const savings = calcSavings(plano.preco_mensal, plano.preco_semestral, 6);
    return savings > 0 ? `Economia de ${formatPrice(savings)} no período` : null;
  }
  if (periodo === "anual" && plano.preco_anual) {
    const savings = calcSavings(plano.preco_mensal, plano.preco_anual, 12);
    return savings > 0 ? `Economia de ${formatPrice(savings)} no ano` : null;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Plan Card
// ---------------------------------------------------------------------------
function PlanCard({
  plano,
  periodo,
  index,
  userEstado,
}: {
  plano: PlanoRow;
  periodo: PeriodicidadeEnum;
  index: number;
  userEstado?: string | null;
}) {
  const { ref, isVisible } = useReveal<HTMLDivElement>({ threshold: 0.1 });
  const isFeatured = plano.slug === "box-aventura";
  const price = getPrice(plano, periodo);
  const savingsLabel = getSavingsLabel(plano, periodo);
  const baseMonthlyPrice = plano.preco_mensal;

  const ctaUrl = `/assinar?plano=${plano.slug}&periodo=${periodo}`;

  return (
    <div
      ref={ref}
      className={cn(
        "relative bg-white rounded-[20px] p-9 shadow-[0_2px_12px_rgba(255,29,142,.10)]",
        "border-2 transition-all duration-700",
        isFeatured ? "border-pink" : "border-transparent",
        "hover:border-pink hover:shadow-[0_6px_28px_rgba(255,29,142,.16)] hover:-translate-y-1",
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10",
        "overflow-hidden"
      )}
      style={{ transitionDelay: `${index * 150}ms` }}
    >
      {/* Featured badge */}
      {isFeatured && (
        <div className="absolute top-[18px] right-[18px] bg-pink text-white font-heading text-[.78rem] font-semibold px-3 py-1 rounded-full">
          ⭐ Mais popular
        </div>
      )}

      {/* Annual best-value badge */}
      {periodo === "anual" && isFeatured && (
        <div className="absolute top-[18px] left-[18px] bg-yellow text-dark font-heading text-[.75rem] font-semibold px-3 py-1 rounded-full">
          Melhor custo-benefício
        </div>
      )}

      {/* Image or placeholder */}
      <div className="mb-5">
        {plano.imagem_url ? (
          <Image
            src={plano.imagem_url}
            alt={`Imagem do plano ${plano.nome}`}
            width={320}
            height={200}
            className="w-full h-36 object-cover rounded-2xl"
          />
        ) : (
          <div
            className="w-full h-36 rounded-2xl flex items-center justify-center text-[3.5rem]"
            style={{
              background: isFeatured
                ? "linear-gradient(135deg, #FFD6EC 0%, #FDF8FF 100%)"
                : "linear-gradient(135deg, #FDF8FF 0%, #FDFACC 100%)",
            }}
            aria-hidden="true"
          >
            {isFeatured ? "🎁" : "📦"}
          </div>
        )}
      </div>

      {/* Name */}
      <div className="font-heading text-[1.6rem] text-dark mb-2">
        {plano.nome}
      </div>

      {/* Description */}
      {plano.descricao && (
        <p className="text-[.92rem] text-dark-mid leading-relaxed mb-5">
          {plano.descricao}
        </p>
      )}

      {/* Features */}
      <ul className="mb-6 space-y-1" aria-label={`O que inclui no ${plano.nome}`}>
        {(plano.features as string[]).map((feature) => (
          <li
            key={feature}
            className="flex items-start gap-2 text-[.9rem] text-dark-mid py-1.5 border-b border-cream last:border-b-0"
          >
            <Check
              className="h-4 w-4 text-green flex-shrink-0 mt-0.5"
              aria-hidden="true"
            />
            {feature}
          </li>
        ))}
      </ul>

      {/* Price block */}
      <div className="mb-6">
        {/* Crossed-out base price when discounted */}
        {periodo !== "mensal" && baseMonthlyPrice && (
          <div className="text-[.85rem] text-dark-mid line-through mb-0.5">
            {formatPrice(baseMonthlyPrice)}/mês
          </div>
        )}

        {price !== null ? (
          <div className="font-heading text-[2.2rem] text-dark leading-none">
            {formatPrice(price)}{" "}
            <span className="text-[.95rem] font-normal text-dark-mid">
              /mês
            </span>
          </div>
        ) : (
          <div className="font-heading text-[1.4rem] text-dark-mid">
            Preço a definir
          </div>
        )}

        {/* Savings label */}
        {savingsLabel && (
          <div className="text-[.82rem] text-green font-semibold mt-1">
            🎉 {savingsLabel}
          </div>
        )}

        {freteLabel(userEstado) && (
          <div className="text-[.82rem] text-green font-semibold mt-1">
            🚚 {freteLabel(userEstado)}
          </div>
        )}
      </div>

      {/* CTA */}
      <Button
        variant={isFeatured ? "default" : "outline"}
        className="w-full"
        asChild
      >
        <Link href={ctaUrl}>Assinar {plano.nome}</Link>
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section
// ---------------------------------------------------------------------------
export function Planos({ planos, userEstado }: PlanosProps) {
  const [periodo, setPeriodo] = useState<PeriodicidadeEnum>("anual");
  const { ref: headerRef, isVisible: headerVisible } =
    useReveal<HTMLDivElement>();
  const { ref: toggleRef, isVisible: toggleVisible } =
    useReveal<HTMLDivElement>({ threshold: 0.05 });

  return (
    <section
      id="planos"
      className="py-24 bg-cream scroll-mt-16"
      aria-labelledby="planos-heading"
    >
      <div className="container">
        {/* Header */}
        <div
          ref={headerRef}
          className={cn(
            "text-center mb-12 transition-all duration-700",
            headerVisible
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-8"
          )}
        >
          <span className="inline-block font-heading text-[.85rem] font-semibold uppercase tracking-widest bg-pink-light text-[#D4167A] px-4 py-1 rounded-full mb-4">
            Nossos planos
          </span>
          <h2
            id="planos-heading"
            className="font-heading text-[clamp(2rem,4vw,2.6rem)] text-dark"
          >
            Escolha o que faz sentido para vocês
          </h2>
        </div>

        {/* Periodicidade toggle */}
        <div
          ref={toggleRef}
          className={cn(
            "flex justify-center mb-12 transition-all duration-700",
            toggleVisible
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-6"
          )}
          role="group"
          aria-label="Selecione a periodicidade"
        >
          <div className="inline-flex gap-2 bg-white rounded-full p-1.5 shadow-[0_2px_12px_rgba(255,29,142,.10)]">
            {PERIODOS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setPeriodo(key)}
                className={cn(
                  "font-heading text-[1rem] font-semibold px-7 py-2.5 rounded-full border-2 transition-all duration-200 cursor-pointer",
                  periodo === key
                    ? "bg-pink border-pink text-white shadow-[0_4px_16px_rgba(255,29,142,.35)]"
                    : "bg-transparent border-transparent text-dark-mid hover:text-dark"
                )}
                aria-pressed={periodo === key}
              >
                {label}
                {key === "anual" && (
                  <span className="ml-1.5 text-[.65rem] bg-yellow text-dark rounded-full px-1.5 py-0.5 font-semibold align-middle">
                    -18%
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Plan cards */}
        {planos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-[800px] mx-auto">
            {planos.map((plano, i) => (
              <PlanCard
                key={plano.id}
                plano={plano}
                periodo={periodo}
                index={i}
                userEstado={userEstado}
              />
            ))}
          </div>
        ) : (
          /* Fallback when Supabase not configured yet */
          <div className="text-center py-16 text-dark-mid">
            <div className="text-5xl mb-4" aria-hidden="true">
              📦
            </div>
            <p className="font-heading text-xl text-dark mb-2">
              Planos em breve
            </p>
            <p className="text-sm">
              Configure o banco de dados para exibir os planos.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
