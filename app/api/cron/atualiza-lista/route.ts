/**
 * GET /api/cron/atualiza-lista
 *
 * Dias 11–19 às 11:00 UTC. Detecta novos mensalistas confirmados após a
 * geração do relatório do dia 10 e atualiza o relatório em conteudo_site.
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
  // "2025-07-01" → "ciclo_2025_07_lista"
  const [ano, mes] = cicloDb.split("-");
  return `ciclo_${ano}_${mes}_lista`;
}

function cicloDisplay(cicloDb: string): string {
  // "2025-07-01" → "2025-07-20"
  return cicloDb.slice(0, 7) + "-20";
}

export async function GET(request: Request) {
  if (!autorizarCron(request)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const adminEmail = process.env.ADMIN_EMAIL;
  const cicloDb = cicloAtual();
  const chave = cicloKey(cicloDb);

  // Busca relatório existente
  const { data: relatorioRow } = await supabase
    .from("conteudo_site")
    .select("valor_texto")
    .eq("chave", chave)
    .maybeSingle();

  const relatorioAnterior = relatorioRow?.valor_texto
    ? JSON.parse(relatorioRow.valor_texto)
    : null;

  const totalAnterior: number = relatorioAnterior?.total ?? 0;

  // Busca mensalistas com entrega confirmada para este ciclo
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
            .select("id, user_id, periodicidade, plano_id, endereco_id, pet_id, planos(nome, slug)")
            .in("id", assinaturaIdsMensais)
            .eq("periodicidade", "mensal")
        ).data ?? []
      : [];

  // Busca semestral+anual garantidas
  const { data: garantidasRaw } = await supabase
    .from("assinaturas")
    .select("id, user_id, periodicidade, plano_id, creditos_usados, creditos_envio, endereco_id, pet_id, planos(nome, slug)")
    .eq("status", "ativo")
    .in("periodicidade", ["semestral", "anual"]);

  const garantidas = (garantidasRaw ?? []).filter(
    (a) => a.creditos_usados < a.creditos_envio
  );

  const todasAssinaturas = [
    ...garantidas.map((a) => ({ ...a, tipo: "garantido" as const })),
    ...mensaisRows.map((a) => ({ ...a, tipo: "confirmado" as const, creditos_usados: 0, creditos_envio: 1 })),
  ];

  const totalAtual = todasAssinaturas.length;

  // Sem mudança — não precisa atualizar
  if (totalAtual === totalAnterior) {
    return NextResponse.json({ ok: true, atualizado: false, total: totalAtual });
  }

  // Coleta IDs únicos para batch queries
  const userIds = Array.from(new Set(todasAssinaturas.map((a) => a.user_id)));
  const petIds = Array.from(new Set(todasAssinaturas.map((a) => a.pet_id).filter((x): x is string => x != null)));
  const enderecoIds = Array.from(new Set(todasAssinaturas.map((a) => a.endereco_id).filter((x): x is string => x != null)));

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

  // Monta lista
  const lista = todasAssinaturas.map((a) => {
    const profile = profileMap.get(a.user_id);
    const pet = a.pet_id ? petMap.get(a.pet_id) : null;
    const endereco = a.endereco_id ? enderecoMap.get(a.endereco_id) : null;
    const plano = a.planos as { nome: string; slug: string } | null;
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
    total: totalAtual,
    porPlano,
    porPorte,
    lista,
  };

  await supabase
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

  // CSV
  const csv = buildCsv(lista);
  const csvBase64 = Buffer.from(csv).toString("base64");

  if (adminEmail) {
    const novosMensalistas = totalAtual - totalAnterior;
    await sendEmail({
      to: adminEmail,
      subject: `[Animado Pets] Lista atualizada — ciclo ${cicloDisplay(cicloDb)} (+${novosMensalistas})`,
      html: emailAdminListaCiclo({
        cicloDisplay: cicloDisplay(cicloDb),
        total: totalAtual,
        porPorte,
        porPlano,
        novosMensalistas,
      }),
      attachments: [{ filename: `lista_${chave}.csv`, content: csvBase64 }],
    });
  }

  await supabase.from("audit_logs").insert({
    user_id: null,
    acao: `lista_ciclo_atualizada:total=${totalAtual}`,
    tabela: "conteudo_site",
  });

  return NextResponse.json({ ok: true, atualizado: true, total: totalAtual, anterior: totalAnterior });
}

// ---------------------------------------------------------------------------

type ListaItem = {
  nomeTutor: string; cpf: string; telefone: string;
  nomeCao: string; porteCao: string;
  plano: string; periodicidade: string;
  endereco: { rua: string; numero: string; complemento: string; bairro: string; cidade: string; estado: string; cep: string };
};

function escapeCsv(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function buildCsv(lista: ListaItem[]): string {
  const header = "nome_tutor,cpf,telefone,nome_cao,porte_cao,plano,periodicidade,rua,numero,complemento,bairro,cidade,estado,cep";
  const rows = lista.map((item) =>
    [
      item.nomeTutor, item.cpf, item.telefone,
      item.nomeCao, item.porteCao,
      item.plano, item.periodicidade,
      item.endereco.rua, item.endereco.numero, item.endereco.complemento,
      item.endereco.bairro, item.endereco.cidade, item.endereco.estado, item.endereco.cep,
    ]
      .map(escapeCsv)
      .join(",")
  );
  return [header, ...rows].join("\n");
}
