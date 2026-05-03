"use client";

import { useState } from "react";
import {
  LayoutDashboard,
  Package,
  PawPrint,
  User,
  CreditCard,
  Menu,
  X,
  LogOut,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

import type {
  AssinaturaRow,
  PlanoRow,
  PetRow,
  ProfileRow,
  EntregaRow,
  PagamentoRow,
  EnderecoRow,
} from "@/types/database";
import { VisaoGeral } from "./sections/visao-geral";
import { Entregas } from "./sections/entregas";
import { MeuCao } from "./sections/meu-cao";
import { MeuPerfil } from "./sections/meu-perfil";
import { Pagamento } from "./sections/pagamento";
import { PausarModal } from "./modals/pausar-modal";
import { CancelarModal } from "./modals/cancelar-modal";
import { UpgradeModal } from "./modals/upgrade-modal";

// ---------------------------------------------------------------------------
// Tipos exportados
// ---------------------------------------------------------------------------

export type DashboardData = {
  user: { id: string; email: string };
  profile: ProfileRow | null;
  pets: PetRow[];
  assinaturas: (AssinaturaRow & { planos: PlanoRow })[];
  planos: PlanoRow[];
  entregas: EntregaRow[];
  pagamentos: PagamentoRow[];
  endereco: EnderecoRow | null;
  logoUrl: string | null;
  whatsappLink: string | null;
  nextDelivery: {
    date: string;
    daysUntil: number;
    ciclo: string;
  };
  stats: {
    totalEntregas: number;
    mesesAssinante: number;
  };
};

type Section = "visao-geral" | "entregas" | "meu-cao" | "meu-perfil" | "pagamento";

const navItems: { id: Section; label: string; icon: React.ElementType }[] = [
  { id: "visao-geral", label: "Visão Geral", icon: LayoutDashboard },
  { id: "entregas", label: "Entregas", icon: Package },
  { id: "meu-cao", label: "Meu Cão", icon: PawPrint },
  { id: "meu-perfil", label: "Meu Perfil", icon: User },
  { id: "pagamento", label: "Pagamento", icon: CreditCard },
];

function petAvatar(genero: "macho" | "femea" | null | undefined): string {
  return genero === "femea" ? "🐩" : "🐶";
}

function porteLabel(porte: string | null | undefined): string {
  const map: Record<string, string> = {
    micro: "Micro",
    pequeno: "Pequeno",
    medio: "Médio",
    grande: "Grande",
  };
  return porte ? (map[porte] ?? porte) : "";
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export function DashboardShell({ data }: { data: DashboardData }) {
  const [activeSection, setActiveSection] = useState<Section>("visao-geral");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pausarOpen, setPausarOpen] = useState(false);
  const [cancelarOpen, setCancelarOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  // Multi-pet selection: default to first pet's id
  const [selectedPetId, setSelectedPetId] = useState<string | null>(
    data.pets[0]?.id ?? null
  );

  // Derived: selected pet and its linked assinatura
  const selectedPet =
    data.pets.find((p) => p.id === selectedPetId) ?? data.pets[0] ?? null;

  const selectedAssinatura =
    data.assinaturas.find((a) => a.pet_id === selectedPetId) ??
    data.assinaturas[0] ??
    null;

  // Entregas filtered by selected assinatura
  const selectedEntregas = selectedAssinatura
    ? data.entregas.filter((e) => e.assinatura_id === selectedAssinatura.id)
    : data.entregas;

  // Pagamentos filtered by selected assinatura
  const selectedPagamentos = selectedAssinatura
    ? data.pagamentos.filter((p) => p.assinatura_id === selectedAssinatura.id)
    : data.pagamentos;

  // Next entrega for selected assinatura
  const nextEntrega =
    selectedEntregas.find((e) => e.ciclo === data.nextDelivery.ciclo) ?? null;

  function navigate(section: Section) {
    setActiveSection(section);
    setMobileOpen(false);
  }

  function handleSelectPet(petId: string) {
    setSelectedPetId(petId);
  }

  const meuCaoLabel =
    activeSection === "meu-cao" && selectedPet
      ? selectedPet.nome
      : "Meu Cão";

  return (
    <div className="flex min-h-screen bg-cream">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-dark-mid/10 flex flex-col transition-transform duration-300",
          "lg:relative lg:translate-x-0 lg:flex",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="px-6 py-4 border-b border-dark-mid/10 flex items-center justify-between">
          {data.logoUrl ? (
            <img
              src={data.logoUrl}
              alt="Animado Pets"
              className="h-8 object-contain"
            />
          ) : (
            <span className="font-heading text-xl font-bold text-dark">
              Animado <span className="text-pink">Pets</span>
            </span>
          )}
          <button
            className="lg:hidden text-dark-mid hover:text-dark"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Pets list */}
        {data.pets.length > 0 && (
          <div className="px-4 py-3 border-b border-dark-mid/10">
            <p className="text-[10px] font-semibold text-dark-mid/60 uppercase tracking-wide px-2 mb-2">
              Meus Pets
            </p>
            <div className="space-y-1">
              {data.pets.map((pet) => (
                <button
                  key={pet.id}
                  onClick={() => handleSelectPet(pet.id)}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors text-left",
                    selectedPetId === pet.id
                      ? "bg-pink/10 text-pink border border-pink/20"
                      : "text-dark-mid hover:bg-cream hover:text-dark"
                  )}
                >
                  <span className="text-base leading-none">{petAvatar(pet.genero)}</span>
                  <div className="min-w-0">
                    <p className="truncate leading-tight">{pet.nome}</p>
                    {pet.porte && (
                      <p className="text-[10px] text-dark-mid/60 leading-tight">
                        {porteLabel(pet.porte)}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map(({ id, label, icon: Icon }) => {
            const displayLabel = id === "meu-cao" ? meuCaoLabel : label;
            return (
              <button
                key={id}
                onClick={() => navigate(id)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors",
                  activeSection === id
                    ? "bg-pink text-white shadow-sm"
                    : "text-dark-mid hover:bg-pink-light hover:text-dark"
                )}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                <span className="truncate">{displayLabel}</span>
              </button>
            );
          })}

          {/* Assinar novo plano */}
          <a
            href="/assinar"
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-dark-mid hover:bg-pink-light hover:text-dark transition-colors"
          >
            <Plus className="h-4 w-4 flex-shrink-0" />
            Assinar novo plano
          </a>
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-dark-mid/10">
          <p className="text-xs text-dark-mid/60 text-center mb-2">
            {data.user.email}
          </p>
          <a
            href="/api/auth/signout"
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm text-dark-mid hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </a>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Mobile header */}
        <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-dark-mid/10 px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="text-dark-mid hover:text-dark"
          >
            <Menu className="h-6 w-6" />
          </button>
          {data.logoUrl ? (
            <img src={data.logoUrl} alt="Animado Pets" className="h-7 object-contain" />
          ) : (
            <span className="font-heading font-bold text-dark">
              Animado <span className="text-pink">Pets</span>
            </span>
          )}
        </div>

        {/* Section content */}
        <div className="flex-1 p-4 lg:p-8 max-w-4xl w-full mx-auto">
          {activeSection === "visao-geral" && (
            <VisaoGeral
              data={data}
              selectedAssinatura={selectedAssinatura}
              nextEntrega={nextEntrega}
              onPausar={() => setPausarOpen(true)}
              onCancelar={() => setCancelarOpen(true)}
              onUpgrade={() => setUpgradeOpen(true)}
            />
          )}
          {activeSection === "entregas" && (
            <Entregas
              entregas={selectedEntregas}
              assinatura={selectedAssinatura}
            />
          )}
          {activeSection === "meu-cao" && <MeuCao pet={selectedPet} />}
          {activeSection === "meu-perfil" && (
            <MeuPerfil
              profile={data.profile}
              endereco={data.endereco}
              email={data.user.email}
            />
          )}
          {activeSection === "pagamento" && (
            <Pagamento
              assinatura={selectedAssinatura}
              pagamentos={selectedPagamentos}
            />
          )}
        </div>
      </main>

      {/* Modals */}
      <PausarModal isOpen={pausarOpen} onClose={() => setPausarOpen(false)} />
      <CancelarModal
        isOpen={cancelarOpen}
        onClose={() => setCancelarOpen(false)}
        assinatura={selectedAssinatura}
      />
      <UpgradeModal
        isOpen={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        assinatura={selectedAssinatura}
        planos={data.planos}
      />
    </div>
  );
}
