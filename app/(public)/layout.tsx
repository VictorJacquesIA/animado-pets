import type { Metadata } from "next";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { createClient } from "@/lib/supabase/server";
import type { ConteudoSiteRow } from "@/types/database";

export const metadata: Metadata = {
  title: {
    default: "Animado Pets",
    template: "%s | Animado Pets",
  },
};

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let logoUrl: string | null = null;
  const conteudoMap = new Map<string, ConteudoSiteRow>();

  try {
    const supabase = createClient();
    const { data } = await supabase.from("conteudo_site").select("*");
    if (data) {
      for (const row of data) {
        conteudoMap.set(row.chave, row);
      }
      logoUrl = conteudoMap.get("logo_url")?.valor_imagem_url ?? null;
    }
  } catch {
    // Graceful degradation — env vars not set
  }

  return (
    <>
      <Header logoUrl={logoUrl} />
      <main className="flex-1">{children}</main>
      <Footer logoUrl={logoUrl} conteudoMap={conteudoMap} />
    </>
  );
}
