"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { calcularFreteBox, calcularFreteTapete } from "@/lib/frete/calcular";

interface Props {
  tipo?: "box" | "tapete";
  userId?: string;
  className?: string;
}

function maskCep(v: string) {
  const n = v.replace(/\D/g, "").slice(0, 8);
  if (n.length <= 5) return n;
  return `${n.slice(0, 5)}-${n.slice(5)}`;
}

function formatValor(v: number) {
  return `R$ ${v.toFixed(2).replace(".", ",")}`;
}

export function SimuladorFrete({ tipo = "box", userId, className }: Props) {
  const [cep, setCep] = useState("");
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState<{ gratis: boolean; valor: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function calcular(cepValue: string) {
    const clean = cepValue.replace(/\D/g, "");
    if (clean.length !== 8) return;
    setLoading(true);
    setErro(null);
    setResultado(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const data = (await res.json()) as { erro?: boolean; uf?: string };
      if (data.erro || !data.uf) {
        setErro("CEP não encontrado.");
        return;
      }
      if (tipo === "tapete") {
        const supabase = createClient();
        const frete = await calcularFreteTapete(data.uf, userId, supabase);
        setResultado(frete);
      } else {
        setResultado(calcularFreteBox(data.uf));
      }
    } catch {
      setErro("Erro ao buscar CEP. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={className}>
      <div className="flex gap-2 items-center">
        <input
          type="text"
          inputMode="numeric"
          placeholder="00000-000"
          value={cep}
          onChange={(e) => {
            const masked = maskCep(e.target.value);
            setCep(masked);
            if (masked.replace(/\D/g, "").length === 8) calcular(masked);
          }}
          className="h-10 flex-1 rounded-xl border border-dark-mid/25 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-pink focus:border-transparent"
        />
        {loading && (
          <Loader2 className="h-4 w-4 animate-spin text-pink flex-shrink-0" />
        )}
      </div>
      {resultado && !loading && (
        <p
          className={
            resultado.gratis
              ? "mt-1.5 text-sm font-semibold text-green"
              : "mt-1.5 text-sm text-dark-mid"
          }
        >
          {resultado.gratis ? "🎉 Frete grátis!" : `🚚 Frete: ${formatValor(resultado.valor)}`}
        </p>
      )}
      {erro && !loading && (
        <p className="mt-1.5 text-xs text-red-500">{erro}</p>
      )}
    </div>
  );
}
