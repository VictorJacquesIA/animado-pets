"use client";

import { useReveal } from "@/hooks/use-reveal";
import { cn } from "@/lib/utils";

type ConteudoMap = Map<string, { valor_texto: string | null; valor_imagem_url: string | null }>;

const reviews = [
  {
    stars: 5,
    text: "Minha cadela fica ansiosa esperando a box chegar. A qualidade dos brinquedos é incrível — muito melhor do que o que eu encontrava no pet shop por esse preço.",
    avatar: "👩",
    name: "Ana Claudia",
    pet: "Tutora da Mel 🐕",
  },
  {
    stars: 5,
    text: "Chegou tudo certinho e meu Bidu ficou louco! Os petiscos artesanais são de outra qualidade. Recomendo demais para qualquer tutor que queira o melhor pro seu cão.",
    avatar: "👨",
    name: "Rafael Souza",
    pet: "Tutor do Bidu 🐩",
  },
  {
    stars: 5,
    text: "Moro em apartamento e meu dog é tratado como rei. A Animado Pets entende isso — os produtos chegam com um cuidado que faz toda a diferença.",
    avatar: "👩",
    name: "Juliana Lima",
    pet: "Tutora do Thor 🐶",
  },
];

function ReviewCard({
  review,
  index,
  fotoUrl,
}: {
  review: (typeof reviews)[0];
  index: number;
  fotoUrl: string | null;
}) {
  const { ref, isVisible } = useReveal<HTMLDivElement>({ threshold: 0.1 });

  return (
    <article
      ref={ref}
      className={cn(
        "bg-cream rounded-[20px] p-7 transition-all duration-700",
        "hover:-translate-y-1",
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
      )}
      style={{ transitionDelay: `${index * 120}ms` }}
    >
      {/* Stars */}
      <div
        className="text-pink text-[1rem] tracking-widest mb-4"
        aria-label={`${review.stars} de 5 estrelas`}
      >
        {"★".repeat(review.stars)}
      </div>

      {/* Review text */}
      <blockquote className="text-[.95rem] text-dark leading-relaxed mb-5 italic">
        &ldquo;{review.text}&rdquo;
      </blockquote>

      {/* Author */}
      <footer className="flex items-center gap-3">
        {fotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={fotoUrl}
            alt={review.name}
            className="w-11 h-11 rounded-full object-cover flex-shrink-0"
          />
        ) : (
          <div
            className="w-11 h-11 rounded-full bg-pink-light flex items-center justify-center text-[1.2rem] flex-shrink-0"
            aria-hidden="true"
          >
            {review.avatar}
          </div>
        )}
        <div>
          <div className="font-semibold text-[.9rem] text-dark">{review.name}</div>
          <div className="text-[.82rem] text-dark-mid">{review.pet}</div>
        </div>
      </footer>
    </article>
  );
}

export function Depoimentos({ conteudoMap }: { conteudoMap: ConteudoMap }) {
  const { ref: headerRef, isVisible: headerVisible } = useReveal<HTMLDivElement>();

  return (
    <section className="py-24 bg-white" aria-labelledby="depoimentos-heading">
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
            Depoimentos
          </span>
          <h2
            id="depoimentos-heading"
            className="font-heading text-[clamp(2rem,4vw,2.6rem)] text-dark"
          >
            O que os tutores estão dizendo 🐾
          </h2>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviews.map((review, i) => (
            <ReviewCard
              key={review.name}
              review={review}
              index={i}
              fotoUrl={
                conteudoMap.get(`depoimento_${i + 1}_foto_url`)?.valor_imagem_url ?? null
              }
            />
          ))}
        </div>
      </div>
    </section>
  );
}
