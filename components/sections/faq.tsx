"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

import { useReveal } from "@/hooks/use-reveal";
import { cn } from "@/lib/utils";

const faqs = [
  {
    q: "O que vem na Box Animado Pets?",
    a: "Cada box vem com petiscos artesanais 100% naturais, brinquedos interativos e itens surpresa selecionados de acordo com o porte do seu cão. O conteúdo é renovado todo mês para nunca repetir o mesmo produto.",
  },
  {
    q: "Qual a diferença entre o Box Animado e o Box Aventura?",
    a: "O Box Animado é nosso plano de entrada: 2 petiscos artesanais, 1 brinquedo por porte, 1 item surpresa e cartão personalizado. O Box Aventura é o plano premium, com 4 petiscos artesanais premium, 2 brinquedos para estímulo mental e 1 item surpresa exclusivo — ideal para cães cheios de energia.",
  },
  {
    q: "Posso cancelar a qualquer momento?",
    a: "Sim! Você pode cancelar ou pausar sua assinatura diretamente pelo painel de cliente, a qualquer hora e sem multa. Não precisamos de aviso prévio nem burocracia.",
  },
  {
    q: "Os tapetes higiênicos já estão disponíveis?",
    a: "Os planos de tapetes higiênicos estão em desenvolvimento e serão lançados em breve. Você pode se cadastrar na lista de espera em /assinar?aba=tapete para ser avisado primeiro e garantir condições exclusivas no lançamento.",
  },
  {
    q: "O frete é realmente grátis?",
    a: "Sim! O frete está 100% incluso no preço de todos os planos. O valor que você vê na tela é exatamente o que você paga — sem surpresas no checkout.",
  },
  {
    q: "Quando minha box é enviada?",
    a: "As boxes são enviadas mensalmente. Após a confirmação do pagamento, você recebe um e-mail com o código de rastreio para acompanhar a entrega em tempo real. O prazo de entrega é de 5 a 10 dias úteis dependendo da sua região.",
  },
];

function FaqItem({
  faq,
  index,
  isOpen,
  onToggle,
}: {
  faq: (typeof faqs)[0];
  index: number;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const { ref, isVisible } = useReveal<HTMLDivElement>({ threshold: 0.05 });

  return (
    <div
      ref={ref}
      className={cn(
        "bg-white rounded-xl overflow-hidden mb-3 shadow-[0_2px_12px_rgba(255,29,142,.10)] border border-cream transition-all duration-700",
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
      )}
      style={{ transitionDelay: `${index * 60}ms` }}
    >
      <button
        className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer bg-transparent border-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink focus-visible:ring-inset"
        onClick={onToggle}
        aria-expanded={isOpen}
        id={`faq-btn-${index}`}
        aria-controls={`faq-answer-${index}`}
      >
        <span className="font-heading text-[1.05rem] font-medium text-dark">
          {faq.q}
        </span>
        <ChevronDown
          className={cn(
            "h-5 w-5 text-dark-mid flex-shrink-0 transition-transform duration-300",
            isOpen && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      <div
        id={`faq-answer-${index}`}
        role="region"
        aria-labelledby={`faq-btn-${index}`}
        className={cn(
          "overflow-hidden transition-all duration-350 ease-in-out",
          isOpen ? "max-h-[300px]" : "max-h-0"
        )}
      >
        <p className="px-6 pb-5 text-[.93rem] text-dark-mid leading-relaxed">
          {faq.a}
        </p>
      </div>
    </div>
  );
}

export function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const { ref: headerRef, isVisible: headerVisible } =
    useReveal<HTMLDivElement>();

  function toggle(i: number) {
    setOpenIndex((prev) => (prev === i ? null : i));
  }

  return (
    <section
      id="faq"
      className="py-24 bg-cream scroll-mt-16"
      aria-labelledby="faq-heading"
    >
      <div className="container">
        {/* Header */}
        <div
          ref={headerRef}
          className={cn(
            "text-center mb-16 transition-all duration-700",
            headerVisible
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-8"
          )}
        >
          <span className="inline-block font-heading text-[.85rem] font-semibold uppercase tracking-widest bg-pink-light text-[#D4167A] px-4 py-1 rounded-full mb-4">
            Dúvidas
          </span>
          <h2
            id="faq-heading"
            className="font-heading text-[clamp(2rem,4vw,2.6rem)] text-dark"
          >
            Principais dúvidas
          </h2>
        </div>

        {/* Accordion list */}
        <div
          className="max-w-[720px] mx-auto"
          role="list"
          aria-label="Perguntas frequentes"
        >
          {faqs.map((faq, i) => (
            <FaqItem
              key={faq.q}
              faq={faq}
              index={i}
              isOpen={openIndex === i}
              onToggle={() => toggle(i)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
