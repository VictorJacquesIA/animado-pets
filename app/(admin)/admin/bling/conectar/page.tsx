/**
 * /admin/bling/conectar
 *
 * Página de início do fluxo OAuth2 com o Bling ERP.
 * Gera a URL de autorização server-side (usa BLING_CLIENT_ID do servidor).
 *
 * Fluxo:
 *   1. Admin clica "Conectar Bling"
 *   2. Redirecionado para Bling OAuth authorize
 *   3. Autoriza o app
 *   4. Bling redireciona para /api/bling/callback?code=...
 *   5. Callback salva tokens e redireciona para /admin/bling
 */

import Link from "next/link";
import { ArrowLeft, ExternalLink, Key, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function ConectarBlingPage() {
  const clientId = process.env.BLING_CLIENT_ID ?? "";
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001";

  const callbackUrl = `${appUrl}/api/bling/callback`;

  const oauthUrl = clientId
    ? `https://www.bling.com.br/Api/v3/oauth/authorize?` +
      new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: callbackUrl,
        state: "animado-pets-admin",
      }).toString()
    : null;

  return (
    <div className="max-w-xl mx-auto py-12 px-4">
      {/* Voltar */}
      <Link
        href="/admin/bling"
        className="inline-flex items-center gap-2 text-sm text-dark-mid hover:text-dark mb-8 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para Bling
      </Link>

      <div className="bg-white rounded-2xl shadow-sm border border-dark-mid/10 p-8">
        {/* Cabeçalho */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center">
            <Key className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-dark">Conectar Bling ERP</h1>
            <p className="text-sm text-dark-mid">Autorização OAuth2</p>
          </div>
        </div>

        <p className="text-sm text-dark-mid leading-relaxed mb-6">
          Clique no botão abaixo para autorizar o Animado Pets a criar pedidos
          e emitir NF-es no seu Bling. Você será redirecionado para a página
          de autorização do Bling e voltará aqui automaticamente.
        </p>

        {/* O que será autorizado */}
        <div className="rounded-xl bg-cream p-4 mb-6 space-y-2">
          <p className="text-xs font-semibold text-dark-mid uppercase tracking-wide mb-3">
            Permissões solicitadas
          </p>
          {[
            "Criar e consultar pedidos de venda",
            "Criar e consultar produtos",
            "Criar e consultar contatos",
            "Receber webhooks de NF-e emitida",
          ].map((item) => (
            <div key={item} className="flex items-center gap-2 text-sm text-dark">
              <ShieldCheck className="h-4 w-4 text-green flex-shrink-0" />
              {item}
            </div>
          ))}
        </div>

        {/* URL de callback (informativo) */}
        <div className="rounded-xl bg-cream p-4 mb-6">
          <p className="text-xs font-semibold text-dark-mid uppercase tracking-wide mb-1">
            URL de callback configurada
          </p>
          <code className="text-xs text-dark break-all">{callbackUrl}</code>
          <p className="text-xs text-dark-mid/70 mt-1">
            Certifique-se de que esta URL está cadastrada no app Bling.
          </p>
        </div>

        {/* Botão de conexão */}
        {oauthUrl ? (
          <Button asChild size="lg" className="w-full">
            <a href={oauthUrl}>
              Conectar com o Bling
              <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
        ) : (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
            <strong>BLING_CLIENT_ID não configurado.</strong> Adicione a
            variável ao seu <code>.env.local</code> e reinicie o servidor.
          </div>
        )}
      </div>
    </div>
  );
}
