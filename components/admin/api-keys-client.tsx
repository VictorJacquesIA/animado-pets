"use client";

import { useState } from "react";
import { Key, Plus, Copy, Check, AlertTriangle, X } from "lucide-react";

type KeyRow = {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  active: boolean;
  last_used_at: string | null;
  created_at: string;
};

const AVAILABLE_SCOPES = [
  { id: "entregas:read", label: "Entregas — leitura" },
  { id: "entregas:write", label: "Entregas — escrita" },
  { id: "assinaturas:read", label: "Assinaturas — leitura" },
  { id: "pagamentos:read", label: "Pagamentos — leitura" },
  { id: "webhooks:receive", label: "Webhooks — receber" },
];

function formatDate(d: string | null) {
  if (!d) return "Nunca";
  return new Date(d).toLocaleDateString("pt-BR");
}

export function ApiKeysClient({ keys }: { keys: KeyRow[] }) {
  const [rows, setRows] = useState<KeyRow[]>(keys);
  const [showModal, setShowModal] = useState(false);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Generate form state
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);

  function toggleScope(s: string) {
    setScopes((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  }

  async function handleGenerate() {
    if (!name.trim()) { setError("Nome é obrigatório."); return; }
    if (scopes.length === 0) { setError("Selecione ao menos um escopo."); return; }
    setError(null);
    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), scopes }),
      });
      const json = await res.json();
      if (!res.ok) { setError(json.error ?? "Erro ao gerar chave."); return; }
      setGeneratedKey(json.key);
      setRows((prev) => [json.record, ...prev]);
    } catch {
      setError("Erro de conexão.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRevoke(id: string) {
    const res = await fetch(`/api/v1/api-keys/${id}`, { method: "DELETE" });
    if (res.ok) {
      setRows((prev) => prev.filter((k) => k.id !== id));
    }
  }

  async function handleToggle(id: string, active: boolean) {
    const res = await fetch(`/api/v1/api-keys/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !active }),
    });
    if (res.ok) {
      setRows((prev) => prev.map((k) => k.id === id ? { ...k, active: !active } : k));
    }
  }

  function copyKey() {
    if (!generatedKey) return;
    navigator.clipboard.writeText(generatedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function closeModal() {
    setShowModal(false);
    setGeneratedKey(null);
    setName("");
    setScopes([]);
    setError(null);
  }

  return (
    <>
      <div className="flex justify-end">
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 text-sm font-medium bg-dark text-white rounded-lg px-4 py-2.5 hover:bg-dark/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Nova chave
        </button>
      </div>

      {/* Keys list */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Key className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Nenhuma chave criada.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {rows.map((k) => (
              <div key={k.id} className="px-5 py-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-dark text-sm">{k.name}</span>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        k.active ? "bg-green/10 text-green" : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {k.active ? "Ativa" : "Inativa"}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-gray-500 mb-1.5">{k.key_prefix}…</p>
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {k.scopes.map((s) => (
                      <span
                        key={s}
                        className="text-xs bg-gray-100 text-gray-600 rounded px-1.5 py-0.5"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-gray-400">
                    Criada {formatDate(k.created_at)} · Último uso {formatDate(k.last_used_at)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => handleToggle(k.id, k.active)}
                    className="text-xs text-gray-500 hover:text-dark border border-gray-200 rounded-lg px-3 py-1.5 transition-colors hover:bg-gray-50"
                  >
                    {k.active ? "Desativar" : "Ativar"}
                  </button>
                  <button
                    onClick={() => handleRevoke(k.id)}
                    className="text-xs text-red-600 hover:text-red-700 border border-red-100 hover:border-red-200 bg-red-50 hover:bg-red-100 rounded-lg px-3 py-1.5 transition-colors"
                  >
                    Revogar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-dark">Nova API Key</h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-dark">
                <X className="h-5 w-5" />
              </button>
            </div>

            {generatedKey ? (
              /* Show key once */
              <div className="space-y-4">
                <div className="flex items-start gap-2 text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Copie agora. Esta chave não será exibida novamente.</span>
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 font-mono break-all">
                    {generatedKey}
                  </code>
                  <button
                    onClick={copyKey}
                    className="shrink-0 flex items-center gap-1.5 text-sm bg-dark text-white rounded-lg px-3 py-2 hover:bg-dark/90 transition-colors"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copiado!" : "Copiar"}
                  </button>
                </div>
                <button
                  onClick={closeModal}
                  className="w-full text-sm font-medium bg-gray-100 text-dark rounded-lg px-4 py-2.5 hover:bg-gray-200 transition-colors"
                >
                  Fechar
                </button>
              </div>
            ) : (
              /* Form */
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Nome da chave</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Integração Bling"
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-2 block">Escopos</label>
                  <div className="space-y-2">
                    {AVAILABLE_SCOPES.map((s) => (
                      <label key={s.id} className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={scopes.includes(s.id)}
                          onChange={() => toggleScope(s.id)}
                          className="rounded border-gray-300"
                        />
                        <span className="text-sm text-dark">{s.label}</span>
                        <span className="text-xs text-gray-400 font-mono">{s.id}</span>
                      </label>
                    ))}
                  </div>
                </div>
                {error && (
                  <p className="text-xs text-red-600">{error}</p>
                )}
                <button
                  onClick={handleGenerate}
                  disabled={isLoading}
                  className="w-full text-sm font-medium bg-dark text-white rounded-lg px-4 py-2.5 hover:bg-dark/90 transition-colors disabled:opacity-50"
                >
                  {isLoading ? "Gerando…" : "Gerar chave"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
