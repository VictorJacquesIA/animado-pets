/**
 * POST /api/pre-cadastro
 *
 * Chamado no step 5 do checkout ANTES de criar a assinatura.
 *
 * 1. Verifica se CPF já existe em profiles
 * 2. Cria conta Supabase (email_confirm: true, senha aleatória nunca exposta)
 * 3. Faz upsert do profile com conta_status = 'pendente'
 * 4. Gera magic link para estabelecer sessão no browser
 * 5. Retorna { userId, tokenHash } ao cliente
 */

import { NextResponse } from "next/server";
import { z } from "zod";

import { createServiceClient } from "@/lib/supabase/server";

const schema = z.object({
  nomeCompleto: z.string().min(3),
  cpf: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length === 11, "CPF inválido"),
  email: z.string().email(),
  telefone: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length >= 10, "Telefone inválido"),
});

export async function POST(request: Request) {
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

  const { nomeCompleto, cpf, email, telefone } = parsed.data;
  const serviceClient = createServiceClient();

  // ── 1. Verificar CPF duplicado ─────────────────────────────────────────────
  const { data: profileExistente } = await serviceClient
    .from("profiles")
    .select("user_id")
    .eq("cpf", cpf)
    .maybeSingle();

  if (profileExistente) {
    return NextResponse.json({ cpfExists: true }, { status: 409 });
  }

  // ── 2. Criar conta Supabase ────────────────────────────────────────────────
  // Senha aleatória — nunca exposta ao usuário; ele definirá a própria via link
  const tempPassword =
    crypto.randomUUID().replace(/-/g, "") +
    crypto.randomUUID().replace(/-/g, "");

  const { data: newUser, error: createError } =
    await serviceClient.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { nome: nomeCompleto },
    });

  if (createError) {
    // E-mail já existe em auth.users
    if (
      createError.message.toLowerCase().includes("already") ||
      createError.message.toLowerCase().includes("exists") ||
      createError.code === "email_exists"
    ) {
      return NextResponse.json({ emailExists: true }, { status: 409 });
    }
    console.error("[pre-cadastro] createUser:", createError);
    return NextResponse.json(
      { error: "Erro ao criar conta. Tente novamente." },
      { status: 500 }
    );
  }

  const userId = newUser.user.id;

  // ── 3. Upsert profile ──────────────────────────────────────────────────────
  await serviceClient.from("profiles").upsert(
    {
      user_id: userId,
      nome: nomeCompleto,
      cpf,
      telefone,
      conta_status: "pendente",
    },
    { onConflict: "user_id" }
  );

  // ── 4. Gerar magic link para sessão imediata ───────────────────────────────
  const { data: linkData, error: linkError } =
    await serviceClient.auth.admin.generateLink({
      type: "magiclink",
      email,
    });

  if (linkError || !linkData?.properties?.hashed_token) {
    console.error("[pre-cadastro] generateLink:", linkError);
    return NextResponse.json(
      { error: "Erro ao gerar link de sessão. Tente novamente." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    userId,
    tokenHash: linkData.properties.hashed_token,
  });
}
