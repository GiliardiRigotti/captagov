import { redirect } from "next/navigation";
import { FileStack, Gauge, PauseCircle, Radar, Settings2, Users } from "lucide-react";
import { AppShell, type AppShellLink } from "@/components/app-shell";
import { getSessionContext } from "@/lib/tenancy";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const context = await getSessionContext();
  if (!context) redirect("/login");
  if (context.mustChangePassword) redirect("/trocar-senha");
  if (context.role === "SUPER_ADMIN") redirect("/admin");

  const links: AppShellLink[] = [
    { href: "/dashboard", label: "Visão geral", icon: Gauge },
    { href: "/dashboard/oportunidades", label: "Radar", icon: Radar },
    { href: "/dashboard/documentos", label: "Documentos", icon: FileStack },
  ];
  if (context.role === "MUNICIPAL_ADMIN") {
    links.push({ href: "/dashboard/usuarios", label: "Usuários", icon: Users });
  }
  links.push({ href: "/dashboard/configuracoes", label: "Perfil e configurações", icon: Settings2 });

  return (
    <AppShell
      links={links}
      subtitle="Ambiente institucional"
      title={context.tenantName ?? "Área de trabalho"}
      userName={context.fullName ?? context.email}
    >
      {context.tenantStatus === "INACTIVE" ? (
        <div className="panel mx-auto max-w-lg p-8 text-center">
          <PauseCircle className="mx-auto text-slate-400" size={40} />
          <h1 className="mt-4 text-xl font-bold text-navy">Município inativo</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            O acesso deste município está temporariamente suspenso. Entre em contato com o administrador da plataforma CaptaGov.
          </p>
        </div>
      ) : (
        children
      )}
    </AppShell>
  );
}
