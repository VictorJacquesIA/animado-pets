// Layout para rotas de admin
// TODO: Adicionar verificação de role "admin" no middleware + redirect se não autorizado
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      {/* Admin sidebar será adicionada em /components/layout/sidebar.tsx */}
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
