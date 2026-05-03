"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useReveal } from "@/hooks/use-reveal";
import { cn } from "@/lib/utils";

type ConteudoMap = Map<string, { valor_texto: string | null; valor_imagem_url: string | null }>;

export function Garantia({ conteudoMap }: { conteudoMap: ConteudoMap }) {
  const { ref, isVisible } = useReveal<HTMLDivElement>();

  const corFundo =
    conteudoMap.get("garantia_cor_fundo")?.valor_texto ??
    "linear-gradient(135deg, #FFD6EC 0%, #FDFACC 100%)";
  const imagemUrl = conteudoMap.get("garantia_imagem_url")?.valor_imagem_url ?? null;

  return (
    <section
      className="py-20"
      style={{ background: corFundo }}
      aria-labelledby="garantia-heading"
    >
      <div className="container">
        <div
          ref={ref}
          className={cn(
            "flex flex-col md:flex-row items-center gap-10 bg-white rounded-[28px] p-10 md:p-12 shadow-[0_16px_48px_rgba(255,29,142,.20)] transition-all duration-700",
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          )}
        >
          {/* Icon or image */}
          {imagemUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imagemUrl}
              alt="Garantia Animado Pets"
              className="w-24 h-24 object-contain flex-shrink-0"
            />
          ) : (
            <div
              className="text-[5rem] flex-shrink-0"
              aria-hidden="true"
              role="img"
              aria-label="Escudo de garantia"
            >
              🛡️
            </div>
          )}

          {/* Content */}
          <div className="text-center md:text-left">
            <h2
              id="garantia-heading"
              className="font-heading text-[clamp(1.6rem,3vw,2rem)] text-dark mb-3"
            >
              Seu cão não ficou feliz? A gente resolve.
            </h2>
            <p className="text-[1rem] text-dark-mid leading-relaxed mb-6 max-w-[540px]">
              Se tem uma coisa que levamos a sério, é a felicidade do seu pet.
              Se algo não sair como esperado — produto danificado, item errado
              ou qualquer problema — nossa equipe resolve sem discussão e sem
              burocracia. Garantia de 7 dias em cada entrega.
            </p>
            <Button variant="secondary" size="lg" asChild>
              <Link href="https://wa.me/5511999999999" target="_blank" rel="noopener noreferrer">
                Falar com a gente 💬
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
