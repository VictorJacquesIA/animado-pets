/**
 * GET /api/cron/lista-ciclo
 *
 * Dia 10 às 11:00 UTC (08:00 Brasília). Gera o relatório mensal de entregas:
 *  - Semestral/anual com créditos disponíveis → "garantido"
 *  - Mensais com entrega confirmada para o ciclo → "confirmado"
 *
 * Salva JSON em conteudo_site (chave: ciclo_YYYY_MM_lista).
 * Envia e-mail ao ADMIN_EMAIL com resumo + CSV em anexo.
 * Proteção: Authorization: Bearer {CRON_SECRET}
 */

import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendEmail, emailAdminListaCiclo } from "@/lib/email";

function autorizarCron(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return true;
  return request.headers.get("authorization") === `Bearer ${cronSecret}`;
}

function cicloAtual(): string {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-01`;
}

function cicloKey(cicloDb: string): string {
  const [ano, mes] = cicloDb.split("-");
  return `ciclo_${ano}_${mes}_lista`;
}

function cicloDisplay(cicloDb: string): string {
  return cicloDb.slice(0, 7) + "-20";
}

// ---------------------------------------------------------------------------

type ListaItem = {
  assinaturaId: string;
  nomeTutor: string; cpf: string; telefone: string;
  nomeCao: string; porteCao: string;
  plano: string; periodicidade: string;
  tipo: "garantido" | "confirmado";
  endereco: { rua: string; numero: string; complemento: string; bairro: string; cidade: string; estado: string; cep: string };
};

function escapeCsv(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function buildCsv(lista: ListaItem[]): string {
  const header = "nome_tutor,cpf,telefone,nome_cao,porte_cao,plano,periodicidade,tipo,rua,numero,complemento,bairro,cidade,estado,cep";
  const rows = lista.map((item) =>
    [
      item.nomeTutor, item.cpf, item.telefone,
      item.nomeCao, item.porteCao,
      item.plano, item.periodicidade, item.tipo,
      item.endereco.rua, item.endereco.numero, item.endereco.complemento,
      item.endereco.bairro, item.endereco.cidade, item.endereco.estado, item.endereco.cep,
    ]
      .map(escapeCsv)
      .join(",")
  );
  return [header, ...rows].join("\n");
}

// ---------------------------------------------------------------------------

export async function GET(request: Request) {
  if (!autorizarCron(request)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const adminEmail = process.env.ADMIN_EMAIL;
  const cicloDb = cicloAtual();
  const chave = cicloKey(cicloDb);

  // ── 1. Semestral + anual com créditos disponíveis (garantido) ─────────────
  const { data: garantidasRaw, error: errGar } = await supabase
    .from("assinaturas")
    .select("id, user_id, periodicidade, endereco_id, pet_id, planos(nome, slug)")
    .eq("status", "ativo")
    .in("periodicidade", ["semestral", "anual"]);

  if (errGar) {
    console.error("[cron/lista-ciclo] Erro ao buscar garantidas:", errGar);
    return NextResponse.json({ error: errGar.message }, { status: 500 });
  }

  // Filtra client-side: creditos_usados < creditos_envio (comparação entre colunas)
  const { data: garantidasComCreditos } = await supabase
    .from("assinaturas")
    .select("id, creditos_usados, creditos_envio")
    .eq("status", "ativo")
    .in("periodicidade", ["semestral", "anual"]);

  const idsComCredito = new Set(
    (garantidasComCreditos ?? [])
      .filter((a) => a.creditos_usados < a.creditos_envio)
      .map((a) => a.id)
  );

  const garantidas = (garantidasRaw ?? []).filter((a) => idsComCredito.has(a.id));

  // ── 2. Mensais com entrega confirmada para este ciclo ─────────────────────
  const { data: entregasMensais } = await supabase
    .from("entregas")
    .select("assinatura_id")
    .eq("ciclo", cicloDb)
    .in("status", ["pagamento_confirmado", "separando", "enviado", "entregue"]);

  const assinaturaIdsMensais = (entregasMensais ?? []).map((e) => e.assinatura_id);

  const mensaisRows =
    assinaturaIdsMensais.length > 0
      ? (
          await supabase
            .from("assinaturas")
            .select("id, user_id, periodicidade, endereco_id, pet_id, planos(nome, slug)")
            .in("id", assinaturaIdsMensais)
            .eq("periodicidade", "mensal")
        ).data ?? []
      : [];

  // ── 3. Batch-fetch profiles, pets, endereços ──────────────────────────────
  const todas = [
    ...garantidas.map((a) => ({ ...a, tipo: "garantido" as const })),
    ...mensaisRows.map((a) => ({ ...a, tipo: "confirmado" as const })),
  ];

  const userIds = Array.from(new Set(todas.map((a) => a.user_id)));
  const petIds = Array.from(new Set(todas.map((a) => a.pet_id).filter((x): x is string => x != null)));
  const enderecoIds = Array.from(new Set(todas.map((a) => a.endereco_id).filter((x): x is string => x != null)));

  const [profilesRes, petsRes, enderecosRes] = await Promise.all([
    supabase.from("profiles").select("user_id, nome, cpf, telefone").in("user_id", userIds),
    petIds.length
      ? supabase.from("pets").select("id, nome, porte").in("id", petIds)
      : { data: [] },
    enderecoIds.length
      ? supabase.from("enderecos").select("id, rua, numero, complemento, bairro, cidade, estado, cep").in("id", enderecoIds)
      : { data: [] },
  ]);

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.user_id, p]));
  const petMap = new Map((petsRes.data ?? []).map((p) => [p.id, p]));
  const enderecoMap = new Map((enderecosRes.data ?? []).map((e) => [e.id, e]));

  // ── 4. Monta lista ────────────────────────────────────────────────────────
  const lista: ListaItem[] = todas.map((a) => {
    const profile = profileMap.get(a.user_id);
    const pet = a.pet_id ? petMap.get(a.pet_id) : null;
    const endereco = a.endereco_id ? enderecoMap.get(a.endereco_id) : null;
    const plano = a.planos as { nome: string } | null;
    return {
      assinaturaId: a.id,
      nomeTutor: profile?.nome ?? "",
      cpf: profile?.cpf ?? "",
      telefone: profile?.telefone ?? "",
      nomeCao: pet?.nome ?? "",
      porteCao: pet?.porte ?? "",
      plano: plano?.nome ?? "",
      periodicidade: a.periodicidade,
      tipo: a.tipo,
      endereco: {
        rua: endereco?.rua ?? "",
        numero: endereco?.numero ?? "",
        complemento: endereco?.complemento ?? "",
        bairro: endereco?.bairro ?? "",
        cidade: endereco?.cidade ?? "",
        estado: endereco?.estado ?? "",
        cep: endereco?.cep ?? "",
      },
    };
  });

  // ── 5. Agrega por plano e porte ───────────────────────────────────────────
  const porPlano: Record<string, number> = {};
  const porPorte: Record<string, number> = {};
  for (const item of lista) {
    porPlano[item.plano] = (porPlano[item.plano] ?? 0) + 1;
    if (item.porteCao) porPorte[item.porteCao] = (porPorte[item.porteCao] ?? 0) + 1;
  }

  const relatorio = {
    ciclo: cicloDb,
    cicloDisplay: cicloDisplay(cicloDb),
    geradoEm: new Date().toISOString(),
    total: lista.length,
    porPlano,
    porPorte,
    lista,
  };

  // ── 6. Salva em conteudo_site ─────────────────────────────────────────────
  const { error: upsertErr } = await supabase
    .from("conteudo_site")
    .upsert(
      {
        chave,
        secao: "crons",
        valor_texto: JSON.stringify(relatorio),
        valor_imagem_url: null,
        updated_by: null,
      },
      { onConflict: "chave" }
    );

  if (upsertErr) {
    console.error("[cron/lista-ciclo] Erro ao salvar relatório:", upsertErr);
  }

  // ── 7. Envia e-mail para o admin com CSV em anexo ─────────────────────────
  if (adminEmail) {
    const csv = buildCsv(lista);
    const csvBase64 = Buffer.from(csv).toString("base64");

    await sendEmail({
      to: adminEmail,
      subject: `[Animado Pets] Lista do ciclo ${cicloDisplay(cicloDb)} — ${lista.length} entregas`,
      html: emailAdminListaCiclo({
        cicloDisplay: cicloDisplay(cicloDb),
        total: lista.length,
        porPorte,
        porPlano,
      }),
      attachments: [{ filename: `lista_${chave}.csv`, content: csvBase64 }],
    });
  }

  // ── 8. Audit log ──────────────────────────────────────────────────────────
  await supabase.from("audit_logs").insert({
    user_id: null,
    acao: `lista_ciclo_gerada:total=${lista.length}`,
    tabela: "conteudo_site",
  });

  return NextResponse.json({
    ok: true,
    ciclo: cicloDb,
    total: lista.length,
    garantidos: garantidas.length,
    confirmados: mensaisRows.length,
  });
}
