import { createServiceClient } from "@/lib/supabase/server";
import { PlanoEditor } from "@/components/admin/plano-editor";
import { NovoPLanoForm } from "@/components/admin/novo-plano-form";

export default async function PlanosPage() {
  const supabase = createServiceClient();
  const { data: planos } = await supabase
    .from("planos")
    .select("*")
    .order("ordem");

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-dark">Planos</h1>
          <p className="text-sm text-gray-500 mt-1">
            Edite os planos disponíveis para assinatura.
          </p>
        </div>
        <NovoPLanoForm />
      </div>

      <div className="space-y-5">
        {(planos ?? []).map((plano) => (
          <PlanoEditor key={plano.id} plano={plano} />
        ))}
      </div>
    </div>
  );
}
