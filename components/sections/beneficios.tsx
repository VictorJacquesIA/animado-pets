"use client";

import { useReveal } from "@/hooks/use-reveal";
import { cn } from "@/lib/utils";

type ConteudoMap = Map<string, { valor_texto: string | null; valor_imagem_url: string | null }>;

interface BenefitData {
  icon: string;
  title: string;
  desc: string;
}

const FALLBACK_BENEFITS: BenefitData[] = [
  {
    icon: "🎁",
    title: "Surpresa todo mês",
    desc: "Produtos novos a cada entrega, sem repetição. A expectativa faz parte da experiência.",
  },
  {
    icon: "🚚",
    title: "Frete sempre grátis",
    desc: "Sem surpresas na hora de pagar. O preço que você vê é o preço que você paga.",
  },
  {
    icon: "❤️",
    title: "Curadoria com carinho",
    desc: "Cada item escolhido pensando no bem-estar do seu cão. Nada genérico, nunca.",
  },
  {
    icon: "🔄",
    title: "Flexibilidade total",
    desc: "Pause, cancele ou ajuste seu plano quando quiser, sem multas ou burocracia.",
  },
  {
    icon: "🏠",
    title: "Feito para a família",
    desc: "Tratamos seu pet com o mesmo amor que você trata. Porque família é família.",
  },
  {
    icon: "💳",
    title: "Pagamento seguro",
    desc: "Cartão de crédito, PIX ou boleto. Ambiente 100% seguro para a sua tranquilidade.",
  },
];

function BenefitCard({ benefit, index }: { benefit: BenefitData; index: number }) {
  const { ref, isVisible } = useReveal<HTMLDivElement>({ threshold: 0.1 });

  return (
    <div
      ref={ref}
      className={cn(
        "rounded-[20px] p-8 border transition-all duration-700 backdrop-blur-sm",
        "bg-white/[.06] border-white/10",
        "hover:bg-white/10 hover:border-pink/30 hover:-translate-y-1",
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
      )}
      style={{ transitionDelay: `${(index % 3) * 100}ms` }}
    >
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center text-[1.6rem] mb-5"
        style={{ background: "rgba(255,29,142,.15)" }}
        aria-hidden="true"
      >
        {benefit.icon}
      </div>
      <h3 className="font-heading text-[1.15rem] text-white mb-2.5">{benefit.title}</h3>
      <p className="text-[.9rem] text-white/60 leading-relaxed">{benefit.desc}</p>
    </div>
  );
}

export function Beneficios({ conteudoMap }: { conteudoMap: ConteudoMap }) {
  const { ref: headerRef, isVisible: headerVisible } = useReveal<HTMLDivElement>();

  const corFundo =
    conteudoMap.get("beneficios_cor_fundo")?.valor_texto ??
    "linear-gradient(135deg, #2D1B2E 0%, #1A100B 100%)";
  const titulo =
    conteudoMap.get("beneficios_titulo")?.valor_texto ??
    "Por que tutores amam a Animado Pets?";
  const badgeText =
    conteudoMap.get("beneficios_badge")?.valor_texto ?? "Por que assinar";

  const benefits: BenefitData[] = (() => {
    try {
      const raw = conteudoMap.get("beneficios_cards")?.valor_texto;
      if (raw) {
        const parsed = JSON.parse(raw) as BenefitData[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return FALLBACK_BENEFITS;
  })();

  return (
    <section
      id="beneficios"
      className="py-24 relative overflow-hidden scroll-mt-16"
      style={{ background: corFundo }}
      aria-labelledby="beneficios-heading"
    >
      {/* Background glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(circle at 80% 20%, rgba(255,29,142,.12) 0%, transparent 55%)",
        }}
      />

      <div className="container relative">
        {/* Header */}
        <div
          ref={headerRef}
          className={cn(
            "text-center mb-16 transition-all duration-700",
            headerVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          )}
        >
          <span
            className="inline-block font-heading text-[.85rem] font-semibold uppercase tracking-widest px-4 py-1 rounded-full mb-4 text-pink"
            style={{ background: "rgba(255,29,142,.2)" }}
          >
            {badgeText}
          </span>
          <h2
            id="beneficios-heading"
            className="font-heading text-[clamp(2rem,4vw,2.6rem)] text-white"
          >
            {titulo}
          </h2>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {benefits.map((benefit, i) => (
            <BenefitCard key={benefit.title} benefit={benefit} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
