/**
 * POST /api/mp/criar-assinatura
 *
 * Rota autenticada (usuário logado).
 *
 * 1. Valida os dados com Zod
 * 2. Busca o plano + verifica mp_preapproval_plan_id
 * 3. Faz upsert do profile, insere endereço e pet
 * 4. Cria assinatura com status='trial' no Supabase
 * 5. Cria preapproval no MP com external_reference = assinatura.id
 * 6. Salva mp_subscription_id na assinatura
 * 7. Retorna { init_point } para o front redirecionar
 */

import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient, createServiceClient } from "@/lib/supabase/server";
import { mp } from "@/lib/mp/client";
import { sendEmail, emailSenhaTemporaria } from "@/lib/email";

// ---------------------------------------------------------------------------
// Validação
// ---------------------------------------------------------------------------

const schema = z.object({
  planoSlug: z.string().min(1),
  periodicidade: z.enum(["mensal", "semestral", "anual"]),
  // Pet
  petNome: z.string().min(1, "Nome do pet é obrigatório"),
  petGenero: z.enum(["macho", "femea"]),
  petPorte: z.enum(["micro", "pequeno", "medio", "grande"]),
  upsellTapete: z.boolean().default(false),
  // Dados pessoais
  nomeCompleto: z.string().min(3, "Nome completo é obrigatório"),
  cpf: z.string().min(11),
  telefone: z.string().min(10),
  // Endereço
  cep: z.string().min(8),
  rua: z.string().min(1),
  numero: z.string().min(1),
  complemento: z.string().optional(),
  bairro: z.string().min(1),
  cidade: z.string().min(1),
  estado: z.string().length(2),
  valorFrete: z.number().min(0).default(0),
});

type Payload = z.infer<typeof schema>;

// Meses de fidelidade por periodicidade (fallback quando plano.meses_fidelidade = 0)
const MESES_FIDELIDADE: Record<string, number> = {
  mensal: 0,
  semestral: 6,
  anual: 12,
};

// Créditos de envio por periodicidade
const CREDITOS_ENVIO: Record<string, number> = {
  mensal: 1,
  semestral: 6,
  anual: 12,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function gerarSenhaTemporaria(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const special = "@#$!";
  const rand = (s: string) => s[Math.floor(Math.random() * s.length)];
  return (
    rand(upper) + rand(lower) + rand(lower) +
    rand(digits) + rand(digits) +
    rand(special) +
    rand(lower) + rand(lower) +
    rand(digits) + rand(digits)
  );
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  // ── Parse + validação ─────────────────────────────────────────────────────
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data: Payload = parsed.data;
  const serviceClient = createServiceClient();

  // ── Busca plano ───────────────────────────────────────────────────────────
  const { data: plano, error: planoError } = await serviceClient
    .from("planos")
    .select("*")
    .eq("slug", data.planoSlug)
    .eq("ativo", true)
    .single();

  if (planoError || !plano) {
    return NextResponse.json({ error: "Plano não encontrado" }, { status: 404 });
  }

  if (!plano.mp_preapproval_plan_id) {
    return NextResponse.json(
      { error: "Plano ainda não sincronizado com o Mercado Pago. Contate o suporte." },
      { status: 400 }
    );
  }

  // Determina valor cobrado por mês conforme periodicidade
  const precoMap: Record<string, number | null> = {
    mensal: plano.preco_mensal,
    semestral: plano.preco_semestral,
    anual: plano.preco_anual,
  };
  const valorMensal = precoMap[data.periodicidade];

  if (!valorMensal) {
    return NextResponse.json(
      { error: "Periodicidade não disponível para este plano" },
      { status: 400 }
    );
  }

  // ── Upsert profile ────────────────────────────────────────────────────────
  const { error: profileError } = await serviceClient
    .from("profiles")
    .upsert(
      {
        user_id: user.id,
        nome: data.nomeCompleto,
        cpf: data.cpf.replace(/\D/g, ""),
        telefone: data.telefone.replace(/\D/g, ""),
      },
      { onConflict: "user_id" }
    );

  if (profileError) {
    console.error("[criar-assinatura] profile upsert:", profileError);
  }

  // ── Insere endereço ───────────────────────────────────────────────────────
  const { data: endereco, error: enderecoError } = await serviceClient
    .from("enderecos")
    .insert({
      user_id: user.id,
      cep: data.cep.replace(/\D/g, ""),
      rua: data.rua,
      numero: data.numero,
      complemento: data.complemento ?? null,
      bairro: data.bairro,
      cidade: data.cidade,
      estado: data.estado.toUpperCase(),
    })
    .select("id")
    .single();

  if (enderecoError || !endereco) {
    console.error("[criar-assinatura] endereco:", enderecoError);
    return NextResponse.json({ error: "Erro ao salvar endereço" }, { status: 500 });
  }

  // ── Insere pet ────────────────────────────────────────────────────────────
  const { data: petRecord, error: petError } = await serviceClient
    .from("pets")
    .insert({
      owner_id: user.id,
      nome: data.petNome,
      genero: data.petGenero,
      porte: data.petPorte,
    })
    .select("id")
    .single();

  if (petError || !petRecord) {
    console.error("[criar-assinatura] pet:", petError);
    return NextResponse.json({ error: "Erro ao salvar dados do pet" }, { status: 500 });
  }

  // ── Cria assinatura (trial) ───────────────────────────────────────────────
  const { data: assinatura, error: assError } = await serviceClient
    .from("assinaturas")
    .insert({
      user_id: user.id,
      plano_id: plano.id,
      status: "trial",
      periodicidade: data.periodicidade,
      endereco_id: endereco.id,
      creditos_envio: CREDITOS_ENVIO[data.periodicidade],
      valor_por_envio: valorMensal,
      upsell_tapete: data.upsellTapete,
      valor_frete: data.valorFrete,
      pet_id: petRecord.id,
    })
    .select("id")
    .single();

  if (assError || !assinatura) {
    console.error("[criar-assinatura] assinatura:", assError);
    return NextResponse.json({ error: "Erro ao criar assinatura" }, { status: 500 });
  }

  // ── Cria preapproval no MP ────────────────────────────────────────────────
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://animadopets.com.br";

  const periodicidadeLabel =
    data.periodicidade.charAt(0).toUpperCase() + data.periodicidade.slice(1);

  let mpRes;
  try {
    mpRes = await mp.criarAssinatura({
      preapproval_plan_id: plano.mp_preapproval_plan_id,
      reason: `${plano.nome} – ${periodicidadeLabel}`,
      payer_email: user.email,
      external_reference: assinatura.id,
      back_url: `${appUrl}/assinatura/obrigado`,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: valorMensal + data.valorFrete,
        currency_id: "BRL",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[criar-assinatura] MP:", msg);
    // Limpa a assinatura trial criada para não deixar registro órfão
    await serviceClient.from("assinaturas").delete().eq("id", assinatura.id);
    return NextResponse.json(
      { error: "Erro ao criar assinatura no Mercado Pago. Tente novamente." },
      { status: 502 }
    );
  }

  // ── Salva mp_subscription_id ──────────────────────────────────────────────
  await serviceClient
    .from("assinaturas")
    .update({ mp_subscription_id: mpRes.id })
    .eq("id", assinatura.id);

  // ── Gera senha, ativa conta e envia credenciais por e-mail ────────────────
  const senhaTemporaria = gerarSenhaTemporaria();

  await Promise.all([
    serviceClient.auth.admin.updateUserById(user.id, { password: senhaTemporaria }),
    serviceClient.from("profiles").update({ conta_status: "ativa" }).eq("user_id", user.id),
  ]);

  await sendEmail({
    to: user.email,
    subject: "Sua conta foi criada! Acesse agora — Animado Pets 🐾",
    html: emailSenhaTemporaria({
      nomeCliente: data.nomeCompleto,
      email: user.email,
      senha: senhaTemporaria,
      appUrl,
    }),
  });

  // ── Retorna init_point para o front redirecionar ───────────────────────────
  return NextResponse.json({
    init_point: mpRes.init_point,
    assinatura_id: assinatura.id,
  });
}
