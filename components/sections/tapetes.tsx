"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cadastrarLeadTapete } from "@/app/actions/leads-tapete";
import { cn, formatPrice } from "@/lib/utils";
import type { PlanoRow } from "@/types/database";

type ConteudoMap = Map<string, { valor_texto: string | null; valor_imagem_url: string | null }>;

// ---------------------------------------------------------------------------
// Waitlist Form — rendered inside the "Em breve" section
// ---------------------------------------------------------------------------
function WaitlistForm() {
  const [isPending, startTransition] = useTransition();
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [showForm, setShowForm] = useState(false);

  function action(formData: FormData) {
    const nome = (formData.get("nome") as string) ?? "";
    const email = (formData.get("email") as string) ?? "";
    setErrorMsg(null);
    startTransition(async () => {
      const res = await cadastrarLeadTapete(nome, email);
      if (res.success) {
        setSuccess(true);
        formRef.current?.reset();
      } else {
        setErrorMsg(res.error ?? "Erro ao cadastrar.");
      }
    });
  }

  if (success) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="animate-fade-up flex flex-col items-center gap-3 py-4"
      >
        <span className="text-[2.5rem]" aria-hidden="true">🐾</span>
        <p className="font-heading text-lg font-semibold text-dark">Você está na lista!</p>
        <p className="text-sm text-dark-mid max-w-[360px] text-center">
          Assim que os planos de tapetes estiverem disponíveis, você será o
          primeiro a saber — com condições exclusivas de lançamento.
        </p>
      </div>
    );
  }

  if (!showForm) {
    return (
      <Button
        variant="outline"
        size="lg"
        onClick={() => setShowForm(true)}
        aria-label="Abrir formulário de lista de espera para tapetes higiênicos"
      >
        Me avise quando lançar 🐾
      </Button>
    );
  }

  return (
    <form
      ref={formRef}
      action={action}
      aria-label="Lista de espera para tapetes higiênicos"
      className="animate-fade-up w-full max-w-[440px] mx-auto flex flex-col gap-3"
      noValidate
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="tapete-nome" className="text-sm font-medium text-dark text-left">
          Seu nome
        </label>
        <input
          id="tapete-nome"
          name="nome"
          type="text"
          required
          minLength={2}
          autoComplete="given-name"
          placeholder="Como você se chama?"
          disabled={isPending}
          className={cn(
            "h-11 w-full rounded-xl border border-dark-mid/25 bg-white px-4 text-sm text-dark placeholder:text-dark-mid/50",
            "focus:outline-none focus:ring-2 focus:ring-pink focus:border-transparent",
            "disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          )}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="tapete-email" className="text-sm font-medium text-dark text-left">
          Seu e-mail
        </label>
        <input
          id="tapete-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="seu@email.com.br"
          disabled={isPending}
          className={cn(
            "h-11 w-full rounded-xl border border-dark-mid/25 bg-white px-4 text-sm text-dark placeholder:text-dark-mid/50",
            "focus:outline-none focus:ring-2 focus:ring-pink focus:border-transparent",
            "disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          )}
        />
      </div>

      {errorMsg && (
        <p
          role="alert"
          aria-live="assertive"
          className="text-sm text-[#D4167A] bg-pink-light rounded-lg px-4 py-2 text-left"
        >
          {errorMsg}
        </p>
      )}

      <div className="flex gap-3 mt-1">
        <Button
          type="submit"
          size="lg"
          disabled={isPending}
          className="flex-1"
          aria-label={isPending ? "Enviando cadastro..." : "Entrar na lista de espera"}
        >
          {isPending ? "Enviando…" : "Quero ser avisado 🐾"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          onClick={() => setShowForm(false)}
          disabled={isPending}
          aria-label="Cancelar cadastro na lista de espera"
        >
          Voltar
        </Button>
      </div>

      <p className="text-xs text-dark-mid/60 text-center mt-1">
        Sem spam. Você pode sair da lista a qualquer momento.
      </p>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Active tapetes section — shown when at least one tapete plan is active
// ---------------------------------------------------------------------------
function TapetesAtivo({
  planos,
  conteudoMap,
}: {
  planos: PlanoRow[];
  conteudoMap: ConteudoMap;
}) {
  const titulo =
    conteudoMap.get("tapetes_titulo")?.valor_texto ?? "Tapetes higiênicos por assinatura";
  const subtitulo =
    conteudoMap.get("tapetes_subtitulo")?.valor_texto ??
    "Esqueça de comprar tapete toda semana. Escolha a quantidade ideal para o porte do seu cão e receba automaticamente — com frete grátis.";
  const badgeText = conteudoMap.get("tapetes_badge")?.valor_texto ?? "Disponível agora";

  return (
    <section
      id="tapetes"
      className="py-24 bg-cream scroll-mt-16"
      aria-labelledby="tapetes-heading"
    >
      <div className="container">
        <div className="text-center mb-12">
          <Badge variant="secondary" className="mb-6 text-sm px-4 py-1.5">
            {badgeText}
          </Badge>
          <h2
            id="tapetes-heading"
            className="font-heading text-[clamp(1.8rem,3.5vw,2.6rem)] text-dark mb-4"
          >
            {titulo}
          </h2>
          <p className="text-[1.05rem] text-dark-mid leading-relaxed max-w-[560px] mx-auto">
            {subtitulo}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-[760px] mx-auto">
          {planos.map((plano) => (
            <div
              key={plano.id}
              className="bg-white rounded-[20px] p-8 text-center shadow-[0_2px_12px_rgba(255,29,142,.10)] border-2 border-transparent hover:border-pink hover:-translate-y-1 transition-all duration-200"
            >
              <div className="text-[2.5rem] mb-4" aria-hidden="true">🧻</div>
              <div className="font-heading text-xl font-semibold text-dark mb-1">
                {plano.nome}
              </div>
              {plano.descricao && (
                <p className="text-xs text-dark-mid mb-3">{plano.descricao}</p>
              )}
              {(plano.features as string[]).slice(0, 3).map((f) => (
                <div key={f} className="flex items-center gap-1.5 text-sm text-dark-mid mb-1">
                  <Check className="h-3.5 w-3.5 text-green flex-shrink-0" />
                  {f}
                </div>
              ))}
              <div className="font-heading text-[1.8rem] text-dark mt-4 mb-1">
                {plano.preco_mensal ? formatPrice(plano.preco_mensal) : "—"}
                <span className="text-sm font-normal text-dark-mid">/mês</span>
              </div>
              <div className="text-xs text-green font-semibold mb-5">🚚 Frete grátis</div>
              <Button asChild className="w-full">
                <Link href={`/assinar?plano=${plano.slug}`}>Assinar {plano.nome}</Link>
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Tapetes Section — switches between "em breve" and active based on DB
// ---------------------------------------------------------------------------
export function Tapetes({
  planosTapete,
  conteudoMap,
}: {
  planosTapete: PlanoRow[];
  conteudoMap: ConteudoMap;
}) {
  const hasActive = planosTapete.some((p) => p.ativo);

  if (hasActive) {
    return <TapetesAtivo planos={planosTapete.filter((p) => p.ativo)} conteudoMap={conteudoMap} />;
  }

  return (
    <section
      id="tapetes"
      className="py-24 bg-white scroll-mt-16"
      aria-labelledby="tapetes-heading"
    >
      <div className="container">
        <div className="max-w-[720px] mx-auto text-center">
          <Badge variant="secondary" className="mb-6 text-sm px-4 py-1.5">
            Em breve
          </Badge>

          <div className="text-[4rem] mb-6 block" aria-hidden="true" role="img" aria-label="Tapete higiênico">
            🧻
          </div>

          <h2
            id="tapetes-heading"
            className="font-heading text-[clamp(1.8rem,3.5vw,2.6rem)] text-dark mb-5"
          >
            Tapetes higiênicos por assinatura
          </h2>

          <p className="text-[1.05rem] text-dark-mid leading-relaxed mb-4 max-w-[560px] mx-auto">
            Esqueça de comprar tapete toda semana. Escolha a quantidade ideal
            para o porte do seu cão e receba automaticamente na sua porta todo
            mês — com frete grátis.
          </p>

          <p className="text-sm text-dark-mid/70 mb-8">
            Disponível nos tamanhos P, M e G. Lançamento em breve.
          </p>

          <div className="flex flex-wrap gap-3 justify-center mb-10">
            {["Alta absorção", "Superfície antiderrapante", "Com atrativo olfativo", "Frete grátis", "Sem fidelidade"].map((feature) => (
              <span
                key={feature}
                className="inline-flex items-center gap-1.5 bg-pink-light text-[#D4167A] text-sm font-medium px-4 py-1.5 rounded-full"
              >
                ✓ {feature}
              </span>
            ))}
          </div>

          <WaitlistForm />

          <div className="mt-14 grid grid-cols-3 gap-4 max-w-[520px] mx-auto">
            {[
              { slug: "tapete-p", label: "Plano P", sub: "Até 10 kg", qty: "30 un/mês" },
              { slug: "tapete-m", label: "Plano M", sub: "10 – 25 kg", qty: "60 un/mês" },
              { slug: "tapete-g", label: "Plano G", sub: "Acima de 25 kg", qty: "90 un/mês" },
            ].map((t) => (
              <div
                key={t.slug}
                className="bg-cream rounded-2xl p-5 text-center border-2 border-dashed border-dark-mid/20 opacity-60"
                aria-label={`${t.label} — em breve`}
              >
                <div className="text-2xl mb-2" aria-hidden="true">🧻</div>
                <div className="font-heading text-base font-semibold text-dark">{t.label}</div>
                <div className="text-[.75rem] text-dark-mid">{t.sub}</div>
                <div className="font-heading text-[1.4rem] text-yellow font-bold mt-1.5">{t.qty}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
