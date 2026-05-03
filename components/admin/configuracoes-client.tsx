"use client";

import { useState, useTransition } from "react";
import { useFormState } from "react-dom";
import {
  Eye, EyeOff, Save, CheckCircle2, AlertCircle, ExternalLink,
  XCircle, RefreshCw, Link2, Package, Webhook,
} from "lucide-react";
import Link from "next/link";
import type { ConfigActionState } from "@/app/(admin)/admin/configuracoes/actions";
import {
  adminSalvarConfigIntegracao,
  adminSincronizarBling,
} from "@/app/(admin)/admin/configuracoes/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type FieldDef = {
  chave: string;
  label: string;
  tipo: "text" | "password" | "textarea";
  placeholder?: string;
};

type SectionDef = {
  id: string;
  label: string;
  descricao?: string;
  fields: FieldDef[];
  extra?: React.ReactNode;
};

const init: ConfigActionState = { success: false };

// ---------------------------------------------------------------------------
// Campo individual com toggle de visibilidade
// ---------------------------------------------------------------------------

function ConfigField({
  field,
  valor,
}: {
  field: FieldDef;
  valor: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [state, dispatch] = useFormState(adminSalvarConfigIntegracao, init);
  const [visible, setVisible] = useState(false);
  const [edited, setEdited] = useState(false);

  const wrappedDispatch = (fd: FormData) => startTransition(() => dispatch(fd));

  const inputClass =
    "flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30 font-mono";

  const saved = state.success && state.chave === field.chave;

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-gray-600 block">{field.label}</label>
      <form action={wrappedDispatch} className="space-y-1">
        <input type="hidden" name="chave" value={field.chave} />
        <div className="flex gap-2 items-start">
          {field.tipo === "textarea" ? (
            <textarea
              name="valor"
              rows={3}
              defaultValue={valor}
              onChange={() => setEdited(true)}
              placeholder={field.placeholder}
              className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30"
            />
          ) : (
            <div className="flex-1 flex gap-1">
              <input
                name="valor"
                type={field.tipo === "password" && !visible ? "password" : "text"}
                defaultValue={valor}
                onChange={() => setEdited(true)}
                placeholder={field.placeholder ?? (field.tipo === "password" ? "••••••••••••••••" : "")}
                className={inputClass}
              />
              {field.tipo === "password" && (
                <button
                  type="button"
                  onClick={() => setVisible((v) => !v)}
                  className="text-gray-400 hover:text-gray-600 px-1"
                  tabIndex={-1}
                >
                  {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              )}
            </div>
          )}
          <button
            type="submit"
            disabled={isPending}
            className="shrink-0 flex items-center gap-1 text-xs font-medium bg-dark text-white rounded-lg px-3 py-2 hover:bg-dark/90 transition-colors disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {isPending ? "…" : "Salvar"}
          </button>
        </div>
        {saved && (
          <p className="flex items-center gap-1 text-xs text-green">
            <CheckCircle2 className="h-3 w-3" /> Salvo com sucesso
          </p>
        )}
        {state.error && state.chave === field.chave && (
          <p className="flex items-center gap-1 text-xs text-red-600">
            <AlertCircle className="h-3 w-3" /> {state.error}
          </p>
        )}
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Seção expansível
// ---------------------------------------------------------------------------

function Section({
  section,
  configMap,
}: {
  section: SectionDef;
  configMap: Map<string, string>;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors"
      >
        <div>
          <span className="font-semibold text-dark">{section.label}</span>
          {section.descricao && (
            <p className="text-xs text-gray-400 mt-0.5">{section.descricao}</p>
          )}
        </div>
        <span className="text-xs text-gray-400">{section.fields.length} campos</span>
      </button>

      {open && (
        <div className="border-t border-gray-100 px-5 py-5 space-y-5">
          {section.fields.map((field) => (
            <ConfigField
              key={field.chave}
              field={field}
              valor={configMap.get(field.chave) ?? ""}
            />
          ))}
          {section.extra}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Seção de status operacional do Bling
// ---------------------------------------------------------------------------

function BlingStatusSection({
  conectado,
  expirado,
  ultimoToken,
  planos,
  appUrl,
  searchParams,
  clientIdConfigurado,
  webhookConfigurado,
}: {
  conectado: boolean;
  expirado: boolean;
  ultimoToken: string | null;
  planos: { id: string; nome: string; bling_produto_id: string | null }[];
  appUrl: string;
  searchParams: { success?: string; erro?: string };
  clientIdConfigurado: boolean;
  webhookConfigurado: boolean;
}) {
  const [syncState, syncDispatch] = useFormState(adminSincronizarBling, { success: false });
  const [isPending, startTransition] = useTransition();
  const wrappedSync = (fd: FormData) => startTransition(() => syncDispatch(fd));

  const webhookUrl = `${appUrl}/api/webhooks/bling`;
  const todosSync = planos.length > 0 && planos.every((p) => !!p.bling_produto_id);

  function StatusBadge() {
    if (!conectado)
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 bg-red-50 px-3 py-1 rounded-full">
          <XCircle className="h-4 w-4" /> Não conectado
        </span>
      );
    if (expirado)
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-600 bg-amber-50 px-3 py-1 rounded-full">
          <AlertCircle className="h-4 w-4" /> Token expirado
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-green bg-green/10 px-3 py-1 rounded-full">
        <CheckCircle2 className="h-4 w-4" /> Conectado
      </span>
    );
  }

  return (
    <div className="space-y-4">
      {/* Alertas OAuth callback */}
      {searchParams.success === "conectado" && (
        <div className="rounded-xl bg-green/10 border border-green/30 px-4 py-3 flex items-center gap-2 text-sm text-green">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          Bling conectado com sucesso! Agora sincronize os produtos abaixo.
        </div>
      )}
      {searchParams.erro && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-sm text-red-700">
          <XCircle className="h-4 w-4 flex-shrink-0" />
          Erro ao conectar: <strong>{searchParams.erro}</strong>
        </div>
      )}

      {/* Conexão OAuth */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-gray-400" />
            <span className="font-semibold text-dark text-sm">Conexão OAuth2</span>
          </div>
          <StatusBadge />
        </div>
        {ultimoToken && (
          <p className="text-xs text-gray-400">
            Último token salvo em: {new Date(ultimoToken).toLocaleString("pt-BR")}
          </p>
        )}
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/bling/conectar">
            {conectado ? "Reconectar" : "Conectar Bling"}
          </Link>
        </Button>
      </div>

      {/* Produtos */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-gray-400" />
          <span className="font-semibold text-dark text-sm">Produtos no Bling</span>
        </div>

        {planos.length > 0 && (
          <div className="rounded-xl overflow-hidden border border-gray-100">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-400">Plano</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-400">ID Bling</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-400">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {planos.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 text-dark font-medium">{p.nome}</td>
                    <td className="px-4 py-2.5 text-gray-400 font-mono text-xs">{p.bling_produto_id ?? "—"}</td>
                    <td className="px-4 py-2.5">
                      {p.bling_produto_id ? (
                        <span className="inline-flex items-center gap-1 text-xs text-green font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Sincronizado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-600 font-medium">
                          <AlertCircle className="h-3.5 w-3.5" /> Pendente
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <form action={wrappedSync}>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={!conectado || expirado || isPending}
            className={cn((!conectado || expirado) && "opacity-50 cursor-not-allowed")}
          >
            <RefreshCw className={cn("mr-2 h-4 w-4", isPending && "animate-spin")} />
            {isPending ? "Sincronizando…" : "Sincronizar produtos"}
          </Button>
          {(!conectado || expirado) && (
            <p className="text-xs text-gray-400 mt-2">Conecte o Bling primeiro.</p>
          )}
          {syncState.success && (
            <p className="flex items-center gap-1 text-xs text-green mt-2">
              <CheckCircle2 className="h-3 w-3" /> {syncState.message}
            </p>
          )}
          {syncState.error && (
            <p className="flex items-center gap-1 text-xs text-red-600 mt-2">
              <AlertCircle className="h-3 w-3" /> {syncState.error}
            </p>
          )}
        </form>
      </div>

      {/* Webhook */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-gray-400" />
          <span className="font-semibold text-dark text-sm">Webhook</span>
        </div>
        <div className="rounded-xl bg-gray-50 p-4 space-y-3 text-sm">
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">URL</p>
            <code className="text-dark break-all text-xs">{webhookUrl}</code>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Token</p>
            <code className="text-xs text-dark">
              {webhookConfigurado
                ? "••••••••••••••• (configurado)"
                : "⚠ BLING_WEBHOOK_SECRET não definido"}
            </code>
          </div>
        </div>
      </div>

      {/* Checklist */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5">
        <p className="font-semibold text-dark text-sm mb-4">Checklist de configuração</p>
        <ol className="space-y-3">
          {[
            { done: clientIdConfigurado, text: "BLING_CLIENT_ID e BLING_CLIENT_SECRET no .env" },
            { done: conectado && !expirado, text: "Conectar via OAuth (botão acima)" },
            { done: todosSync, text: "Sincronizar produtos (BOX-ANIMADO, BOX-AVENTURA)" },
            { done: webhookConfigurado, text: "BLING_WEBHOOK_SECRET e webhook configurado no Bling" },
          ].map(({ done, text }, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className={cn(
                "w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold mt-0.5",
                done ? "bg-green/20 text-green" : "bg-gray-100 text-gray-400"
              )}>
                {done ? "✓" : i + 1}
              </span>
              <span className={cn("text-sm", done ? "line-through text-gray-400" : "text-dark")}>{text}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componente principal exportado
// ---------------------------------------------------------------------------

export function ConfiguracoesClient({
  configMap,
  appUrl,
  blingConectado,
  blingExpirado,
  blingUltimoToken,
  blingPlanos,
  blingSearchParams,
  blingClientIdConfigurado,
  blingWebhookConfigurado,
}: {
  configMap: Map<string, string>;
  appUrl: string;
  blingConectado: boolean;
  blingExpirado: boolean;
  blingUltimoToken: string | null;
  blingPlanos: { id: string; nome: string; bling_produto_id: string | null }[];
  blingSearchParams: { success?: string; erro?: string };
  blingClientIdConfigurado: boolean;
  blingWebhookConfigurado: boolean;
}) {
  const sections: SectionDef[] = [
    {
      id: "mp",
      label: "Mercado Pago",
      descricao: "Credenciais da API de pagamentos",
      fields: [
        { chave: "mp_access_token", label: "Access Token", tipo: "password", placeholder: "APP_USR-..." },
        { chave: "mp_public_key", label: "Public Key", tipo: "text", placeholder: "APP_USR-..." },
        { chave: "payment_webhook_secret", label: "Webhook Secret (HMAC)", tipo: "password" },
      ],
    },
    {
      id: "bling",
      label: "Bling ERP — Credenciais",
      descricao: "Client ID, Client Secret e Webhook Secret",
      fields: [
        { chave: "bling_client_id", label: "Client ID", tipo: "text" },
        { chave: "bling_client_secret", label: "Client Secret", tipo: "password" },
        { chave: "bling_webhook_secret", label: "Webhook Secret", tipo: "password" },
      ],
      extra: (
        <div className="pt-2 border-t border-gray-100">
          <p className="text-xs text-gray-500 mb-2">
            Após salvar as credenciais, use o painel abaixo para conectar via OAuth.
          </p>
        </div>
      ),
    },
    {
      id: "resend",
      label: "Resend (E-mail)",
      descricao: "API de envio de e-mails transacionais",
      fields: [
        { chave: "resend_api_key", label: "API Key", tipo: "password", placeholder: "re_..." },
      ],
    },
    {
      id: "upstash",
      label: "Upstash (Redis)",
      descricao: "Cache e rate limiting",
      fields: [
        { chave: "upstash_url", label: "URL", tipo: "text", placeholder: "https://..." },
        { chave: "upstash_token", label: "Token", tipo: "password" },
      ],
    },
    {
      id: "whatsapp",
      label: "WhatsApp",
      descricao: "Link de contato e mensagem de downgrade",
      fields: [
        {
          chave: "whatsapp_url",
          label: "URL WhatsApp (ex: https://wa.me/5511999999999)",
          tipo: "text",
          placeholder: "https://wa.me/55...",
        },
        {
          chave: "whatsapp_msg_downgrade",
          label: "Mensagem de downgrade (pré-preenchida no link)",
          tipo: "textarea",
          placeholder: "Olá! Gostaria de fazer o downgrade da minha assinatura...",
        },
      ],
    },
  ];

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-dark">Configurações</h1>
        <p className="text-sm text-gray-500 mt-1">
          Credenciais e configurações das integrações externas.
        </p>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-700">
        <strong>Atenção:</strong> estas credenciais são armazenadas no banco de dados.
        Para máxima segurança em produção, prefira configurar variáveis de ambiente no servidor.
      </div>

      {/* Credenciais das integrações */}
      <div className="space-y-4">
        {sections.map((section) => (
          <Section key={section.id} section={section} configMap={configMap} />
        ))}
      </div>

      {/* Status operacional do Bling */}
      <div className="space-y-2">
        <h2 className="text-base font-semibold text-dark">Bling ERP — Conexão & Sincronização</h2>
        <p className="text-sm text-gray-400">Status da conexão OAuth, sincronização de produtos e configuração de webhook.</p>
        <BlingStatusSection
          conectado={blingConectado}
          expirado={blingExpirado}
          ultimoToken={blingUltimoToken}
          planos={blingPlanos}
          appUrl={appUrl}
          searchParams={blingSearchParams}
          clientIdConfigurado={blingClientIdConfigurado}
          webhookConfigurado={blingWebhookConfigurado}
        />
      </div>
    </div>
  );
}
