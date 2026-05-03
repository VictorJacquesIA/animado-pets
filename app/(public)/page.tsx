import type { Metadata } from "next";
import Script from "next/script";

import { Beneficios } from "@/components/sections/beneficios";
import { ComoFunciona } from "@/components/sections/como-funciona";
import { Depoimentos } from "@/components/sections/depoimentos";
import { Faq } from "@/components/sections/faq";
import { Garantia } from "@/components/sections/garantia";
import { Hero } from "@/components/sections/hero";
import { Planos } from "@/components/sections/planos";
import { Tapetes } from "@/components/sections/tapetes";
import { createClient } from "@/lib/supabase/server";
import type { PlanoRow, ConteudoSiteRow } from "@/types/database";

// ---------------------------------------------------------------------------
// SEO — Metadata
// ---------------------------------------------------------------------------
export const metadata: Metadata = {
  title: "Animado Pets — Assinatura de pet shop para cães",
  description:
    "Box mensal com petiscos artesanais, brinquedos selecionados por porte e itens surpresa para o seu cão. Frete grátis, cancele quando quiser.",
  keywords: [
    "box para cão",
    "assinatura pet",
    "petisco artesanal cão",
    "dog box brasil",
    "clube de assinatura pet shop",
    "brinquedo para cachorro assinatura",
  ],
  openGraph: {
    title: "Animado Pets — Uma caixinha de amor todo mês para o seu cão",
    description:
      "Box mensal com petiscos artesanais, brinquedos selecionados por porte e itens surpresa. Frete grátis. Sem fidelidade.",
    type: "website",
    locale: "pt_BR",
    siteName: "Animado Pets",
    // images: [{ url: "/og-animado-pets.jpg", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Animado Pets — Assinatura de pet shop para cães",
    description:
      "Box mensal com petiscos artesanais e brinquedos selecionados. Frete grátis, cancele quando quiser.",
  },
  alternates: {
    canonical: "/",
  },
};

// ---------------------------------------------------------------------------
// JSON-LD Schema.org
// ---------------------------------------------------------------------------
function JsonLd({ planos }: { planos: PlanoRow[] }) {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://animadopets.com.br";

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Animado Pets",
    url: baseUrl,
    description:
      "Clube de assinatura de pet shop para cães — boxes mensais com petiscos artesanais e brinquedos selecionados por porte.",
    potentialAction: {
      "@type": "SearchAction",
      target: `${baseUrl}/busca?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Animado Pets",
    url: baseUrl,
    logo: `${baseUrl}/logo.png`,
    sameAs: [
      "https://instagram.com/animadopets",
      "https://wa.me/5511999999999",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      availableLanguage: "Portuguese",
      areaServed: "BR",
    },
  };

  const productSchemas = planos.map((plano) => ({
    "@context": "https://schema.org",
    "@type": "Product",
    name: plano.nome,
    description: plano.descricao ?? undefined,
    url: `${baseUrl}/assinar?plano=${plano.slug}`,
    brand: { "@type": "Brand", name: "Animado Pets" },
    offers: {
      "@type": "Offer",
      priceCurrency: "BRL",
      price: plano.preco_mensal ?? plano.preco_anual ?? 0,
      availability: plano.ativo
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      priceValidUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
    },
  }));

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "O que vem na Box Animado Pets?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Cada box vem com petiscos artesanais 100% naturais, brinquedos interativos e itens surpresa selecionados de acordo com o porte do seu cão.",
        },
      },
      {
        "@type": "Question",
        name: "Posso cancelar a qualquer momento?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Sim! Você pode cancelar ou pausar sua assinatura diretamente pelo painel de cliente, a qualquer hora e sem multa.",
        },
      },
      {
        "@type": "Question",
        name: "O frete é realmente grátis?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Sim! O frete está 100% incluso no preço de todos os planos, em todo o Brasil.",
        },
      },
    ],
  };

  return (
    <Script
      id="json-ld"
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify([websiteSchema, organizationSchema, ...productSchemas, faqSchema]),
      }}
      strategy="afterInteractive"
    />
  );
}

// ---------------------------------------------------------------------------
// Page — Server Component
// ---------------------------------------------------------------------------
export default async function HomePage() {
  let planos: PlanoRow[] = [];
  let planosTapete: PlanoRow[] = [];
  const conteudoMap = new Map<string, ConteudoSiteRow>();
  let userEstado: string | null | undefined = undefined; // undefined = not logged in

  try {
    const supabase = createClient();

    const [planosRes, tapeteRes, conteudoRes, userRes] = await Promise.all([
      supabase
        .from("planos")
        .select("*")
        .eq("tipo", "box")
        .eq("ativo", true)
        .order("ordem", { ascending: true }),
      supabase
        .from("planos")
        .select("*")
        .eq("tipo", "tapete")
        .order("ordem", { ascending: true }),
      supabase.from("conteudo_site").select("*"),
      supabase.auth.getUser(),
    ]);

    if (!planosRes.error && planosRes.data) planos = planosRes.data as PlanoRow[];
    if (!tapeteRes.error && tapeteRes.data) planosTapete = tapeteRes.data as PlanoRow[];
    if (!conteudoRes.error && conteudoRes.data) {
      for (const row of conteudoRes.data) {
        conteudoMap.set(row.chave, row as ConteudoSiteRow);
      }
    }

    const user = userRes.data.user;
    if (user) {
      const { data: endereco } = await supabase
        .from("enderecos")
        .select("estado")
        .eq("user_id", user.id)
        .maybeSingle();
      userEstado = endereco?.estado ?? null;
    }
  } catch {
    // Graceful degradation
  }

  return (
    <>
      <JsonLd planos={planos} />

      <Hero conteudoMap={conteudoMap} />

      <ComoFunciona conteudoMap={conteudoMap} />

      <Planos planos={planos} userEstado={userEstado} />

      <Tapetes planosTapete={planosTapete} conteudoMap={conteudoMap} />

      <Beneficios conteudoMap={conteudoMap} />

      <Depoimentos conteudoMap={conteudoMap} />

      <Garantia conteudoMap={conteudoMap} />

      <Faq />
    </>
  );
}
