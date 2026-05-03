"use client";

import { useReveal } from "@/hooks/use-reveal";
import { cn } from "@/lib/utils";

type ConteudoMap = Map<string, { valor_texto: string | null; valor_imagem_url: string | null }>;

interface StepData {
  num: string;
  icon: string;
  title: string;
  desc: string;
}

const FALLBACK_STEPS: StepData[] = [
  {
    num: "1",
    icon: "🐾",
    title: "Nos conte sobre seu cão",
    desc: "Nome, porte e personalidade. Cada box é pensada especialmente para ele.",
  },
  {
    num: "2",
    icon: "🎯",
    title: "Escolha seu plano",
    desc: "Box Animado ou Box Aventura — e a periodicidade que faz sentido para você.",
  },
  {
    num: "3",
    icon: "📬",
    title: "Receba em casa todo mês",
    desc: "Uma entrega especial na sua porta com frete grátis. Todo mês, sem falta.",
  },
  {
    num: "4",
    icon: "❤️",
    title: "Pet feliz, você feliz",
    desc: "Pause ou cancele quando quiser, sem multa. A gente aposta que não vai querer.",
  },
];

function StepCard({ step, index }: { step: StepData; index: number }) {
  const { ref, isVisible } = useReveal<HTMLDivElement>({ threshold: 0.1 });

  return (
    <div
      ref={ref}
      className={cn(
        "bg-cream rounded-[20px] p-8 text-center relative z-10 transition-all duration-700",
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
      )}
      style={{ transitionDelay: `${index * 100}ms` }}
    >
      {/* Step number circle */}
      <div
        className="w-14 h-14 rounded-full bg-pink flex items-center justify-center mx-auto mb-5 font-heading text-2xl font-bold text-white"
        style={{ boxShadow: "0 4px 16px rgba(255,29,142,.4)" }}
        aria-hidden="true"
      >
        {step.num}
      </div>
      <span className="text-[2.4rem] mb-3.5 block" aria-hidden="true">
        {step.icon}
      </span>
      <h3 className="font-heading text-lg font-semibold text-dark mb-2.5">
        {step.title}
      </h3>
      <p className="text-sm text-dark-mid leading-relaxed">{step.desc}</p>
    </div>
  );
}

export function ComoFunciona({ conteudoMap }: { conteudoMap: ConteudoMap }) {
  const { ref: headerRef, isVisible: headerVisible } = useReveal<HTMLDivElement>();

  const steps: StepData[] = (() => {
    try {
      const raw = conteudoMap.get("como_funciona_cards")?.valor_texto;
      if (raw) {
        const parsed = JSON.parse(raw) as StepData[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return FALLBACK_STEPS;
  })();

  return (
    <section
      id="como-funciona"
      className="py-24 bg-white scroll-mt-16"
      aria-labelledby="como-funciona-heading"
    >
      <div className="container">
        {/* Header */}
        <div
          ref={headerRef}
          className={cn(
            "text-center mb-16 transition-all duration-700",
            headerVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          )}
        >
          <span className="inline-block font-heading text-[.85rem] font-semibold uppercase tracking-widest bg-pink-light text-[#D4167A] px-4 py-1 rounded-full mb-4">
            Simples assim
          </span>
          <h2
            id="como-funciona-heading"
            className="font-heading text-[clamp(2rem,4vw,2.6rem)] text-dark"
          >
            Como funciona?
          </h2>
        </div>

        {/* Steps grid — connecting line only on desktop */}
        <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Gradient connecting line */}
          <div
            className="hidden lg:block absolute top-[36px] left-[10%] right-[10%] h-0.5 rounded-full"
            style={{ background: "linear-gradient(90deg, #FF1D8E, #E5D84A)" }}
            aria-hidden="true"
          />

          {steps.map((step, i) => (
            <StepCard key={step.num} step={step} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
