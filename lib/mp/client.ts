/**
 * Cliente HTTP para a API do Mercado Pago (MP Subscriptions).
 *
 * Usa fetch nativo — sem dependência do SDK oficial.
 * Em desenvolvimento usa MP_ACCESS_TOKEN_TEST; em produção usa PAYMENT_SECRET_KEY.
 */

const MP_API_BASE = "https://api.mercadopago.com";

function getAccessToken(): string {
  const isDev = process.env.NODE_ENV !== "production";
  if (isDev && process.env.MP_ACCESS_TOKEN_TEST) {
    return process.env.MP_ACCESS_TOKEN_TEST;
  }
  const token = process.env.PAYMENT_SECRET_KEY;
  if (!token) throw new Error("PAYMENT_SECRET_KEY não configurado");
  return token;
}

async function mpFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${MP_API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAccessToken()}`,
      ...(options.headers as Record<string, string>),
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`MP API ${res.status} em ${path}: ${body}`);
  }

  return res.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type MpAutoRecurring = {
  frequency: number;
  frequency_type: "months" | "days";
  transaction_amount: number;
  currency_id: string;
  start_date?: string;
  end_date?: string;
};

export type MpPreapprovalPlanPayload = {
  reason: string;
  auto_recurring: MpAutoRecurring;
  back_url: string;
  payment_methods_allowed?: {
    payment_types?: { id: string }[];
  };
};

export type MpPreapprovalPlanResponse = {
  id: string;
  reason: string;
  status: string;
  init_point: string;
  auto_recurring: MpAutoRecurring;
};

export type MpPreapprovalPayload = {
  preapproval_plan_id: string;
  reason: string;
  payer_email: string;
  external_reference?: string;
  back_url: string;
  auto_recurring: MpAutoRecurring;
};

export type MpPreapprovalResponse = {
  id: string;
  status: "authorized" | "pending" | "cancelled" | "paused";
  init_point: string;
  payer_id?: number;
  payer_email?: string;
  preapproval_plan_id: string;
  external_reference?: string;
  reason?: string;
  auto_recurring: MpAutoRecurring;
  summarized?: {
    charged_amount?: number;
    last_charged_date?: string;
    last_charged_status?: string;
  };
  date_created?: string;
  last_modified?: string;
};

// ---------------------------------------------------------------------------
// Funções exportadas
// ---------------------------------------------------------------------------

export const mp = {
  /** Cria um plano de assinatura recorrente no MP (feito uma vez por plano) */
  criarPlano(payload: MpPreapprovalPlanPayload) {
    return mpFetch<MpPreapprovalPlanResponse>("/preapproval_plan", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  /** Cria uma assinatura (preapproval) para um assinante — retorna init_point */
  criarAssinatura(payload: MpPreapprovalPayload) {
    return mpFetch<MpPreapprovalResponse>("/preapproval", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  /** Busca os dados de uma assinatura pelo ID do MP */
  buscarAssinatura(id: string) {
    return mpFetch<MpPreapprovalResponse>(`/preapproval/${id}`);
  },

  /** Atualiza dados de uma assinatura existente no MP (PATCH) */
  atualizarAssinatura(
    id: string,
    payload: Partial<Pick<MpPreapprovalPayload, "reason" | "auto_recurring">>
  ) {
    return mpFetch<MpPreapprovalResponse>(`/preapproval/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};
