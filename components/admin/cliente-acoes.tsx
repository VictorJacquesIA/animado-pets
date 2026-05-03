"use client";

import { useState, useTransition } from "react";
import { useFormState } from "react-dom";
import { CheckCircle2, AlertCircle } from "lucide-react";
import type { StatusAssinaturaEnum } from "@/types/database";
import type { ClienteActionState } from "@/app/(admin)/admin/clientes/[id]/actions";
import {
  adminCancelarAssinatura,
  adminReativarAssinatura,
  adminPausarAssinatura,
  adminTrocarPlano,
  adminAplicarDesconto,
  adminEstenderTrial,
  adminEditarCliente,
  adminRedefinirSenha,
  adminReenviarEmailAtivacao,
  adminAtivarConta,
} from "@/app/(admin)/admin/clientes/[id]/actions";

const init: ClienteActionState = { success: false };

function ActionFeedback({ state }: { state: ClienteActionState }) {
  if (!state.success && !state.error) return null;
  return (
    <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${state.success ? "bg-green/10 text-green" : "bg-red-50 text-red-600"}`}>
      {state.success ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
      {state.message ?? state.error}
    </div>
  );
}

function HiddenFields({ userId, assinaturaId }: { userId: string; assinaturaId?: string }) {
  return (
    <>
      <input type="hidden" name="user_id" value={userId} />
      {assinaturaId && <input type="hidden" name="assinatura_id" value={assinaturaId} />}
    </>
  );
}

export function ClienteAcoes({
  userId,
  assinaturaId,
  status,
  planos,
  valorAtual,
  email,
  contaStatus,
  nome,
  cpf,
  telefone,
}: {
  userId: string;
  assinaturaId: string;
  status: StatusAssinaturaEnum;
  planos: { id: string; nome: string }[];
  valorAtual: number | null;
  email: string;
  contaStatus: "pendente" | "ativa";
  nome: string | null;
  cpf: string | null;
  telefone: string | null;
}) {
  const [tab, setTab] = useState<"status" | "plano" | "desconto" | "trial" | "cliente" | "conta">("status");
  const [isPending, startTransition] = useTransition();

  const [cancelState, cancelDispatch] = useFormState(adminCancelarAssinatura, init);
  const [reativarState, reativarDispatch] = useFormState(adminReativarAssinatura, init);
  const [pausarState, pausarDispatch] = useFormState(adminPausarAssinatura, init);
  const [planoState, planoDispatch] = useFormState(adminTrocarPlano, init);
  const [descontoState, descontoDispatch] = useFormState(adminAplicarDesconto, init);
  const [trialState, trialDispatch] = useFormState(adminEstenderTrial, init);
  const [editarState, editarDispatch] = useFormState(adminEditarCliente, init);
  const [senhaState, senhaDispatch] = useFormState(adminRedefinirSenha, init);
  const [ativacaoState, ativacaoDispatch] = useFormState(adminReenviarEmailAtivacao, init);
  const [ativarState, ativarDispatch] = useFormState(adminAtivarConta, init);

  const dispatch = (fn: (fd: FormData) => void) => (fd: FormData) =>
    startTransition(() => fn(fd));

  const btnClass = "w-full text-sm font-medium rounded-lg px-4 py-2 transition-colors disabled:opacity-50";
  const tabClass = (active: boolean) =>
    `text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${active ? "bg-dark text-white" : "text-gray-500 hover:bg-gray-100"}`;

  const allTabs = ["status", "plano", "desconto", "trial", "cliente", "conta"] as const;
  const tabLabels: Record<typeof allTabs[number], string> = {
    status: "Status",
    plano: "Plano",
    desconto: "Desconto",
    trial: "Trial",
    cliente: "Dados",
    conta: "Conta",
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
      <h2 className="font-semibold text-dark">Ações admin</h2>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1">
        {allTabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={tabClass(tab === t)}>
            {tabLabels[t]}
          </button>
        ))}
      </div>

      {/* Status */}
      {tab === "status" && (
        <div className="space-y-2">
          <ActionFeedback state={cancelState} />
          <ActionFeedback state={reativarState} />
          <ActionFeedback state={pausarState} />

          {status !== "cancelado" && (
            <form action={dispatch(cancelDispatch)}>
              <HiddenFields userId={userId} assinaturaId={assinaturaId} />
              <button type="submit" disabled={isPending} className={`${btnClass} bg-red-50 text-red-600 hover:bg-red-100`}>
                Cancelar assinatura
              </button>
            </form>
          )}
          {(status === "cancelado" || status === "pausado" || status === "inadimplente") && (
            <form action={dispatch(reativarDispatch)}>
              <HiddenFields userId={userId} assinaturaId={assinaturaId} />
              <button type="submit" disabled={isPending} className={`${btnClass} bg-green/10 text-green hover:bg-green/20`}>
                Reativar assinatura
              </button>
            </form>
          )}
          {status === "ativo" && (
            <form action={dispatch(pausarDispatch)}>
              <HiddenFields userId={userId} assinaturaId={assinaturaId} />
              <button type="submit" disabled={isPending} className={`${btnClass} bg-amber-50 text-amber-700 hover:bg-amber-100`}>
                Pausar assinatura
              </button>
            </form>
          )}
        </div>
      )}

      {/* Trocar plano */}
      {tab === "plano" && (
        <form action={dispatch(planoDispatch)} className="space-y-3">
          <HiddenFields userId={userId} assinaturaId={assinaturaId} />
          <ActionFeedback state={planoState} />
          <select
            name="plano_id"
            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30"
          >
            <option value="">Selecionar novo plano…</option>
            {planos.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </select>
          <button type="submit" disabled={isPending} className={`${btnClass} bg-dark text-white hover:bg-dark/90`}>
            Trocar plano
          </button>
        </form>
      )}

      {/* Desconto */}
      {tab === "desconto" && (
        <form action={dispatch(descontoDispatch)} className="space-y-3">
          <HiddenFields userId={userId} assinaturaId={assinaturaId} />
          <ActionFeedback state={descontoState} />
          <div>
            <label className="text-xs text-gray-500 mb-1 block">
              Novo valor/mês (atual: {valorAtual != null ? `R$ ${valorAtual.toFixed(2)}` : "—"})
            </label>
            <input
              name="valor"
              type="number"
              step="0.01"
              min="0"
              placeholder="Ex: 49.90"
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30"
            />
          </div>
          <button type="submit" disabled={isPending} className={`${btnClass} bg-dark text-white hover:bg-dark/90`}>
            Aplicar desconto
          </button>
        </form>
      )}

      {/* Trial */}
      {tab === "trial" && (
        <form action={dispatch(trialDispatch)} className="space-y-3">
          <HiddenFields userId={userId} assinaturaId={assinaturaId} />
          <ActionFeedback state={trialState} />
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Novo prazo do trial</label>
            <input
              name="data_renovacao"
              type="date"
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30"
            />
          </div>
          <button type="submit" disabled={isPending} className={`${btnClass} bg-dark text-white hover:bg-dark/90`}>
            Estender trial
          </button>
        </form>
      )}

      {/* Editar dados do cliente */}
      {tab === "cliente" && (
        <form action={dispatch(editarDispatch)} className="space-y-3">
          <HiddenFields userId={userId} />
          <ActionFeedback state={editarState} />
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Nome</label>
            <input
              name="nome"
              defaultValue={nome ?? ""}
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">E-mail</label>
            <input
              name="email"
              type="email"
              defaultValue={email}
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">CPF</label>
            <input
              name="cpf"
              defaultValue={cpf ?? ""}
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Telefone</label>
            <input
              name="telefone"
              defaultValue={telefone ?? ""}
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink/30"
            />
          </div>
          <button type="submit" disabled={isPending} className={`${btnClass} bg-dark text-white hover:bg-dark/90`}>
            Salvar dados
          </button>
        </form>
      )}

      {/* Conta — senha e ativação */}
      {tab === "conta" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            Status da conta:
            <span className={`font-semibold px-2 py-0.5 rounded-full ${contaStatus === "ativa" ? "bg-green/10 text-green" : "bg-amber-100 text-amber-700"}`}>
              {contaStatus}
            </span>
          </div>

          {/* Redefinir senha */}
          <form action={dispatch(senhaDispatch)} className="space-y-2">
            <input type="hidden" name="user_id" value={userId} />
            <input type="hidden" name="email" value={email} />
            <ActionFeedback state={senhaState} />
            <button type="submit" disabled={isPending} className={`${btnClass} bg-dark text-white hover:bg-dark/90`}>
              Enviar e-mail de redefinição de senha
            </button>
          </form>

          {/* Reenviar e-mail de ativação */}
          {contaStatus === "pendente" && (
            <form action={dispatch(ativacaoDispatch)} className="space-y-2">
              <input type="hidden" name="user_id" value={userId} />
              <input type="hidden" name="email" value={email} />
              <ActionFeedback state={ativacaoState} />
              <button type="submit" disabled={isPending} className={`${btnClass} bg-amber-50 text-amber-700 hover:bg-amber-100`}>
                Reenviar e-mail de ativação
              </button>
            </form>
          )}

          {/* Ativar conta manualmente */}
          {contaStatus === "pendente" && (
            <form action={dispatch(ativarDispatch)} className="space-y-2">
              <input type="hidden" name="user_id" value={userId} />
              <ActionFeedback state={ativarState} />
              <button type="submit" disabled={isPending} className={`${btnClass} bg-blue-50 text-blue-600 hover:bg-blue-100`}>
                Ativar conta manualmente
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
