// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any;

const SUL = ["RS", "SC", "PR"];
const SUDESTE = ["SP", "RJ", "MG", "ES"];
const CENTRO_OESTE = ["DF", "GO", "MT", "MS"];
const NORDESTE = ["BA", "SE", "AL", "PE", "PB", "RN", "CE", "PI", "MA"];
const NORTE = ["PA", "AM", "RO", "AC", "RR", "AP", "TO"];

export const TABELA_FRETE: Record<string, number> = {
  ...Object.fromEntries(SUL.map((s) => [s, 0])),
  ...Object.fromEntries(SUDESTE.map((s) => [s, 18.9])),
  ...Object.fromEntries(CENTRO_OESTE.map((s) => [s, 22.9])),
  ...Object.fromEntries(NORDESTE.map((s) => [s, 27.9])),
  ...Object.fromEntries(NORTE.map((s) => [s, 34.9])),
};

export function calcularFreteBox(estado: string): { gratis: boolean; valor: number } {
  const uf = estado.toUpperCase();
  if (SUL.includes(uf)) return { gratis: true, valor: 0 };
  const valor = TABELA_FRETE[uf] ?? 34.9;
  return { gratis: false, valor };
}

export async function calcularFreteTapete(
  estado: string,
  userId?: string,
  supabase?: AnySupabase
): Promise<{ gratis: boolean; valor: number }> {
  const uf = estado.toUpperCase();
  const valorPadrao = TABELA_FRETE[uf] ?? 34.9;

  if (userId && supabase) {
    const { data: assinaturas } = await supabase
      .from("assinaturas")
      .select("plano_id")
      .eq("user_id", userId)
      .eq("status", "ativo");

    if (assinaturas?.length) {
      const planoIds = (assinaturas as { plano_id: string }[]).map((a) => a.plano_id);
      const { data: planoBox } = await supabase
        .from("planos")
        .select("id")
        .in("id", planoIds)
        .eq("tipo", "box")
        .limit(1)
        .maybeSingle();

      if (planoBox) return { gratis: true, valor: 0 };
    }
  }

  return { gratis: false, valor: valorPadrao };
}
