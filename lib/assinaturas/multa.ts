/**
 * Cálculo de multa por cancelamento antecipado durante período de fidelidade.
 *
 * Fórmula: meses_restantes × valor_por_envio × 0,5
 *
 * Usar em:
 *   - Dashboard ao exibir opção de cancelamento
 *   - Webhook ao processar evento de cancelamento do MP
 *   - Painel admin ao cancelar manualmente
 */

import type { AssinaturaRow } from "@/types/database";

type AssinaturaParaMulta = Pick<
  AssinaturaRow,
  "data_fim_fidelidade" | "valor_por_envio"
>;

/**
 * Retorna o valor da multa em R$ (com 2 casas decimais).
 * Retorna 0 quando não há fidelidade ativa ou já expirou.
 */
export function calcularMulta(assinatura: AssinaturaParaMulta): number {
  if (!assinatura.data_fim_fidelidade || !assinatura.valor_por_envio) return 0;

  const hoje = new Date();
  const dataFim = new Date(assinatura.data_fim_fidelidade);

  if (hoje >= dataFim) return 0;

  // Meses restantes arredondados para cima (cada mês iniciado conta)
  const diffMs = dataFim.getTime() - hoje.getTime();
  const mesesRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24 * 30.44));

  if (mesesRestantes <= 0) return 0;

  const multa = mesesRestantes * assinatura.valor_por_envio * 0.5;
  return Math.round(multa * 100) / 100;
}

/** Formata multa como string BRL (ex: "R$ 54,95") */
export function formatarMulta(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);
}

/** Calcula meses restantes de fidelidade (0 se não há fidelidade ativa) */
export function mesesRestantesFidelidade(
  dataFimFidelidade: string | null
): number {
  if (!dataFimFidelidade) return 0;
  const hoje = new Date();
  const dataFim = new Date(dataFimFidelidade);
  if (hoje >= dataFim) return 0;
  const diffMs = dataFim.getTime() - hoje.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24 * 30.44));
}
