import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Combina classes Tailwind CSS com suporte a condicionais.
 * Utilizado pelos componentes shadcn/ui e pelos componentes do projeto.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formata um valor em centavos para BRL.
 * Ex: formatCurrency(2990) → "R$ 29,90"
 */
export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

/**
 * Formata um valor em reais para BRL.
 * Ex: formatPrice(109.9) → "R$ 109,90"
 * (Use para valores vindos do banco — Supabase retorna NUMERIC como number)
 */
export function formatPrice(reais: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(reais);
}

/**
 * Calcula a economia total de um plano em uma periodicidade.
 * Ex: calcSavings(109.90, 99.90, 6) → 60.00
 */
export function calcSavings(
  baseMonthly: number,
  discountedMonthly: number,
  months: number
): number {
  return Math.round((baseMonthly - discountedMonthly) * months * 100) / 100;
}

/**
 * Retorna as iniciais de um nome (máximo 2 caracteres).
 * Ex: getInitials("João Silva") → "JS"
 */
export function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}
