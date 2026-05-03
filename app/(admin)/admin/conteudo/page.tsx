import { createServiceClient } from "@/lib/supabase/server";
import { ConteudoEditor } from "@/components/admin/conteudo-editor";
import type { ConteudoSiteRow } from "@/types/database";

const SECOES = [
  // ── Identidade visual ────────────────────────────────────────────────────
  {
    id: "geral",
    label: "Identidade visual",
    campos: [
      { chave: "logo_principal", label: "Logo do site", tipo: "image" },
    ],
  },
  // ── Hero ─────────────────────────────────────────────────────────────────
  {
    id: "hero",
    label: "Hero",
    campos: [
      { chave: "hero_titulo", label: "Título principal", tipo: "text" },
      { chave: "hero_subtitulo", label: "Subtítulo", tipo: "textarea" },
      { chave: "hero_cta", label: "Texto do botão CTA", tipo: "text" },
      { chave: "hero_cor_destaque", label: "Cor de destaque (hex)", tipo: "text" },
      { chave: "hero_card_flutuante", label: "Texto do card flutuante", tipo: "textarea" },
      { chave: "hero_badge_1", label: "Badge 1", tipo: "text" },
      { chave: "hero_badge_2", label: "Badge 2", tipo: "text" },
      { chave: "hero_badge_3", label: "Badge 3", tipo: "text" },
      { chave: "hero_imagem", label: "Imagem de fundo", tipo: "image" },
    ],
  },
  // ── Como funciona ─────────────────────────────────────────────────────────
  {
    id: "como_funciona",
    label: "Como funciona",
    campos: [
      { chave: "como_funciona_titulo", label: "Título da seção", tipo: "text" },
      { chave: "como_funciona_card1_titulo", label: "Card 1 — Título", tipo: "text" },
      { chave: "como_funciona_card1_texto", label: "Card 1 — Texto", tipo: "textarea" },
      { chave: "como_funciona_card1_icone", label: "Card 1 — Ícone (emoji ou nome)", tipo: "text" },
      { chave: "como_funciona_card2_titulo", label: "Card 2 — Título", tipo: "text" },
      { chave: "como_funciona_card2_texto", label: "Card 2 — Texto", tipo: "textarea" },
      { chave: "como_funciona_card2_icone", label: "Card 2 — Ícone", tipo: "text" },
      { chave: "como_funciona_card3_titulo", label: "Card 3 — Título", tipo: "text" },
      { chave: "como_funciona_card3_texto", label: "Card 3 — Texto", tipo: "textarea" },
      { chave: "como_funciona_card3_icone", label: "Card 3 — Ícone", tipo: "text" },
      { chave: "como_funciona_card4_titulo", label: "Card 4 — Título", tipo: "text" },
      { chave: "como_funciona_card4_texto", label: "Card 4 — Texto", tipo: "textarea" },
      { chave: "como_funciona_card4_icone", label: "Card 4 — Ícone", tipo: "text" },
    ],
  },
  // ── Benefícios ────────────────────────────────────────────────────────────
  {
    id: "beneficios",
    label: "Benefícios",
    campos: [
      { chave: "beneficios_titulo", label: "Título da seção", tipo: "text" },
      { chave: "beneficios_cor_fundo", label: "Cor de fundo (hex)", tipo: "text" },
      { chave: "beneficios_card1_titulo", label: "Card 1 — Título", tipo: "text" },
      { chave: "beneficios_card1_texto", label: "Card 1 — Texto", tipo: "textarea" },
      { chave: "beneficios_card1_icone", label: "Card 1 — Ícone", tipo: "text" },
      { chave: "beneficios_card2_titulo", label: "Card 2 — Título", tipo: "text" },
      { chave: "beneficios_card2_texto", label: "Card 2 — Texto", tipo: "textarea" },
      { chave: "beneficios_card2_icone", label: "Card 2 — Ícone", tipo: "text" },
      { chave: "beneficios_card3_titulo", label: "Card 3 — Título", tipo: "text" },
      { chave: "beneficios_card3_texto", label: "Card 3 — Texto", tipo: "textarea" },
      { chave: "beneficios_card3_icone", label: "Card 3 — Ícone", tipo: "text" },
      { chave: "beneficios_card4_titulo", label: "Card 4 — Título", tipo: "text" },
      { chave: "beneficios_card4_texto", label: "Card 4 — Texto", tipo: "textarea" },
      { chave: "beneficios_card4_icone", label: "Card 4 — Ícone", tipo: "text" },
    ],
  },
  // ── Depoimentos ───────────────────────────────────────────────────────────
  {
    id: "depoimentos",
    label: "Depoimentos",
    campos: [
      { chave: "depoimento_1_nome", label: "Depoimento 1 — Nome", tipo: "text" },
      { chave: "depoimento_1_texto", label: "Depoimento 1 — Texto", tipo: "textarea" },
      { chave: "depoimento_1_foto", label: "Depoimento 1 — Foto do tutor", tipo: "image" },
      { chave: "depoimento_2_nome", label: "Depoimento 2 — Nome", tipo: "text" },
      { chave: "depoimento_2_texto", label: "Depoimento 2 — Texto", tipo: "textarea" },
      { chave: "depoimento_2_foto", label: "Depoimento 2 — Foto do tutor", tipo: "image" },
      { chave: "depoimento_3_nome", label: "Depoimento 3 — Nome", tipo: "text" },
      { chave: "depoimento_3_texto", label: "Depoimento 3 — Texto", tipo: "textarea" },
      { chave: "depoimento_3_foto", label: "Depoimento 3 — Foto do tutor", tipo: "image" },
    ],
  },
  // ── Garantia ──────────────────────────────────────────────────────────────
  {
    id: "garantia",
    label: "Garantia",
    campos: [
      { chave: "garantia_titulo", label: "Título", tipo: "text" },
      { chave: "garantia_texto", label: "Texto", tipo: "textarea" },
      { chave: "garantia_cor_fundo", label: "Cor de fundo (hex)", tipo: "text" },
      { chave: "garantia_imagem", label: "Imagem de ilustração", tipo: "image" },
    ],
  },
  // ── FAQ ───────────────────────────────────────────────────────────────────
  {
    id: "faq",
    label: "FAQ",
    campos: [
      { chave: "faq_1_pergunta", label: "Pergunta 1", tipo: "text" },
      { chave: "faq_1_resposta", label: "Resposta 1", tipo: "textarea" },
      { chave: "faq_2_pergunta", label: "Pergunta 2", tipo: "text" },
      { chave: "faq_2_resposta", label: "Resposta 2", tipo: "textarea" },
      { chave: "faq_3_pergunta", label: "Pergunta 3", tipo: "text" },
      { chave: "faq_3_resposta", label: "Resposta 3", tipo: "textarea" },
      { chave: "faq_4_pergunta", label: "Pergunta 4", tipo: "text" },
      { chave: "faq_4_resposta", label: "Resposta 4", tipo: "textarea" },
      { chave: "faq_5_pergunta", label: "Pergunta 5", tipo: "text" },
      { chave: "faq_5_resposta", label: "Resposta 5", tipo: "textarea" },
    ],
  },
  // ── Footer ────────────────────────────────────────────────────────────────
  {
    id: "footer",
    label: "Footer",
    campos: [
      { chave: "footer_descricao", label: "Descrição da empresa", tipo: "textarea" },
      { chave: "footer_instagram", label: "URL Instagram", tipo: "text" },
      { chave: "footer_facebook", label: "URL Facebook", tipo: "text" },
      { chave: "footer_tiktok", label: "URL TikTok", tipo: "text" },
      { chave: "footer_whatsapp", label: "Número WhatsApp (com DDI)", tipo: "text" },
      { chave: "footer_email_contato", label: "E-mail de contato", tipo: "text" },
      { chave: "footer_link1_label", label: "Link 1 — Rótulo", tipo: "text" },
      { chave: "footer_link1_url", label: "Link 1 — URL", tipo: "text" },
      { chave: "footer_link2_label", label: "Link 2 — Rótulo", tipo: "text" },
      { chave: "footer_link2_url", label: "Link 2 — URL", tipo: "text" },
      { chave: "footer_texto_legal", label: "Texto legal (CNPJ, endereço…)", tipo: "textarea" },
      { chave: "footer_politica_url", label: "URL Política de Privacidade", tipo: "text" },
      { chave: "footer_termos_url", label: "URL Termos de Uso", tipo: "text" },
    ],
  },
  // ── Aviso mensal ──────────────────────────────────────────────────────────
  {
    id: "aviso_mensal",
    label: "Aviso mensal (banner)",
    campos: [
      {
        chave: "aviso_mensal_ativo",
        label: 'Ativo? (escreva "true" para exibir, "false" para ocultar)',
        tipo: "text",
      },
      { chave: "aviso_mensal_texto", label: "Texto do aviso", tipo: "textarea" },
    ],
  },
  // ── Checkout ──────────────────────────────────────────────────────────────
  {
    id: "checkout",
    label: "Checkout — textos dos steps",
    campos: [
      { chave: "checkout_step1_titulo", label: "Step 1 — Título", tipo: "text" },
      { chave: "checkout_step1_subtitulo", label: "Step 1 — Subtítulo", tipo: "text" },
      { chave: "checkout_step2_titulo", label: "Step 2 — Título", tipo: "text" },
      { chave: "checkout_step2_subtitulo", label: "Step 2 — Subtítulo", tipo: "text" },
      { chave: "checkout_step3_titulo", label: "Step 3 — Título", tipo: "text" },
      { chave: "checkout_step3_subtitulo", label: "Step 3 — Subtítulo", tipo: "text" },
      { chave: "checkout_step4_titulo", label: "Step 4 — Título", tipo: "text" },
      { chave: "checkout_step4_subtitulo", label: "Step 4 — Subtítulo", tipo: "text" },
      { chave: "checkout_step5_titulo", label: "Step 5 — Título", tipo: "text" },
      { chave: "checkout_step5_subtitulo", label: "Step 5 — Subtítulo", tipo: "text" },
      { chave: "checkout_step6_titulo", label: "Step 6 — Título (resumo)", tipo: "text" },
    ],
  },
] as const;

export type SecaoConfig = (typeof SECOES)[number];
export type CampoConfig = SecaoConfig["campos"][number];

export default async function ConteudoPage() {
  const supabase = createServiceClient();
  const { data } = await supabase.from("conteudo_site").select("*");

  const conteudoMap = new Map<string, ConteudoSiteRow>(
    (data ?? []).map((row) => [row.chave, row])
  );

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-dark">Conteúdo do site</h1>
        <p className="text-sm text-gray-500 mt-1">
          Edite os textos e imagens exibidos nas páginas públicas.
        </p>
      </div>

      <div className="space-y-5">
        {SECOES.map((secao) => (
          <ConteudoEditor
            key={secao.id}
            secao={secao}
            conteudoMap={conteudoMap}
          />
        ))}
      </div>
    </div>
  );
}
