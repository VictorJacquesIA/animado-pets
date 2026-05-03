import Link from "next/link";
import { Check, Package } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ConteudoMap = Map<string, { valor_texto: string | null; valor_imagem_url: string | null }>;

export function Hero({ conteudoMap }: { conteudoMap: ConteudoMap }) {
  const get = (k: string) => conteudoMap.get(k)?.valor_texto ?? null;
  const getImg = (k: string) => conteudoMap.get(k)?.valor_imagem_url ?? null;

  const badge = get("hero_badge") ?? "Clube de assinatura para tutores apaixonados";
  const heroTitulo = get("hero_titulo");
  const subtitulo =
    get("hero_subtitulo") ??
    "Brinquedos, petiscos artesanais e surpresas selecionadas para quem trata o pet como família. Sem esforço, todo mês, com muito carinho.";
  const corDestaque = get("hero_cor_destaque") ?? "#FF1D8E";
  const ctaPrimario = get("hero_cta_primario") ?? "Quero assinar 🐾";
  const ctaSecundario = get("hero_cta_secundario") ?? "Como funciona?";
  const socialProof = get("hero_social_proof") ?? "Seja um dos primeiros tutores a assinar!";
  const cardImagem = getImg("hero_card_imagem_url");
  const cardNome = get("hero_card_nome") ?? "Box Animado Pets";
  const cardDescricao = get("hero_card_descricao") ?? "5 itens selecionados com carinho todo mês";
  const cardPreco = get("hero_card_preco") ?? "R$ 89,90";
  const badge1 = get("hero_badge_flutuante_1") ?? "Box Premium";
  const badge2 = get("hero_badge_flutuante_2") ?? "Cancele quando quiser";

  return (
    <section
      className="relative overflow-hidden min-h-[88vh] flex items-center py-20"
      style={{
        background: "linear-gradient(135deg, #FFD6EC 0%, #FDF8FF 50%, #FDFACC 100%)",
      }}
    >
      {/* Radial glows */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(circle at 15% 50%, rgba(255,29,142,.18) 0%, transparent 55%), radial-gradient(circle at 85% 30%, rgba(229,216,74,.14) 0%, transparent 50%)",
        }}
      />

      <div className="container relative">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* ── COPY ── */}
          <div>
            {/* Badge */}
            <div className="inline-flex items-center gap-2 bg-white rounded-full px-4 py-1.5 text-sm font-medium shadow-sm mb-6 text-dark-mid">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pink-light text-base">
                🎁
              </span>
              {badge}
            </div>

            {/* Headline */}
            {heroTitulo ? (
              <h1 className="font-heading text-[clamp(2.6rem,5vw,4rem)] leading-[1.1] text-dark mb-5">
                {heroTitulo}
              </h1>
            ) : (
              <h1 className="font-heading text-[clamp(2.6rem,5vw,4rem)] leading-[1.1] text-dark mb-5">
                Uma caixinha de{" "}
                <em className="not-italic text-yellow relative inline-block">
                  amor
                  <span
                    className="absolute bottom-1 left-0 right-0 h-[6px] rounded-sm opacity-45 -z-10"
                    style={{ background: corDestaque }}
                    aria-hidden="true"
                  />
                </em>{" "}
                todo mês
                <br className="hidden sm:block" />
                <span className="text-dark"> para o seu cão.</span>
              </h1>
            )}

            <p className="text-lg text-dark-mid leading-relaxed mb-9 max-w-[460px]">
              {subtitulo}
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap gap-3 mb-10">
              <Button size="xl" asChild>
                <Link href="/assinar">{ctaPrimario}</Link>
              </Button>
              <Button variant="outline" size="xl" asChild>
                <Link href="#como-funciona">{ctaSecundario}</Link>
              </Button>
            </div>

            {/* Social proof */}
            <div className="flex items-center gap-3 text-sm text-dark-mid">
              <div className="flex" aria-hidden="true">
                {["🐶", "🐾", "🐕"].map((emoji, i) => (
                  <span
                    key={i}
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-cream bg-pink-light text-base",
                      i !== 0 && "-ml-2.5"
                    )}
                  >
                    {emoji}
                  </span>
                ))}
              </div>
              <span>{socialProof}</span>
            </div>
          </div>

          {/* ── FLOATING CARD ── */}
          <div className="relative hidden lg:flex items-center justify-center">
            {/* Floating badge: top-right */}
            <div
              className={cn(
                "absolute top-[-16px] right-[-24px] z-30",
                "bg-white rounded-xl px-4 py-3 shadow-[0_6px_28px_rgba(255,29,142,.16)]",
                "flex items-center gap-3 text-sm font-medium",
                "animate-bounce-soft [animation-delay:800ms]"
              )}
              aria-hidden="true"
            >
              <Package className="h-5 w-5 text-pink flex-shrink-0" />
              <div>
                <div className="font-semibold text-dark text-[0.8rem]">{badge1}</div>
                <div className="text-dark-mid text-[0.72rem]">Chegando essa semana!</div>
              </div>
            </div>

            {/* Main card — floatCard animation */}
            <div
              className="bg-white rounded-[28px] shadow-[0_16px_48px_rgba(255,29,142,.20)] p-8 w-[340px] relative z-20 animate-bounce-soft"
              aria-label="Prévia da Box Animado Pets"
            >
              {/* Card image */}
              {cardImagem ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cardImagem}
                  alt={cardNome}
                  className="w-full aspect-square rounded-[18px] object-cover mb-5"
                />
              ) : (
                <div
                  className="w-full aspect-square rounded-[18px] flex items-center justify-center text-[5rem] mb-5"
                  style={{
                    background: "linear-gradient(135deg, #FFD6EC 0%, #FDFACC 100%)",
                  }}
                  aria-hidden="true"
                >
                  🐶📦
                </div>
              )}

              <div className="font-heading text-[1.3rem] font-semibold text-dark mb-1">
                {cardNome}
              </div>
              <div className="text-sm text-dark-mid mb-4">{cardDescricao}</div>

              {/* Mini checklist */}
              <ul className="space-y-1.5 mb-5" aria-label="Itens da box">
                {[
                  "2 Petiscos Artesanais",
                  "1 Brinquedo por porte",
                  "1 Item surpresa",
                  "Cartão personalizado",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-dark-mid">
                    <Check className="h-3.5 w-3.5 text-green flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="flex items-baseline gap-1.5">
                <strong className="font-heading text-[1.8rem] text-dark">{cardPreco}</strong>
                <span className="text-sm text-dark-mid">/mês • frete grátis</span>
              </div>
            </div>

            {/* Floating badge: bottom-left */}
            <div
              className={cn(
                "absolute bottom-6 left-[-32px] z-30",
                "bg-white rounded-xl px-4 py-3 shadow-[0_6px_28px_rgba(255,29,142,.16)]",
                "flex items-center gap-3 text-sm font-medium",
                "animate-bounce-soft [animation-delay:1600ms]"
              )}
              aria-hidden="true"
            >
              <Check className="h-5 w-5 text-green flex-shrink-0" />
              <div>
                <div className="font-semibold text-dark text-[0.8rem]">{badge2}</div>
                <div className="text-dark-mid text-[0.72rem]">Sem fidelidade obrigatória</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
