import { redirect } from "next/navigation";
import { Building2, Gauge, ScrollText, ShieldCheck, Users } from "lucide-react";
import { AppShell, type AppShellLink } from "@/components/app-shell";
import { getSessionContext } from "@/lib/tenancy";

const links: AppShellLink[] = [
  { href: "/admin", label: "Dashboard", icon: Gauge },
  { href: "/admin/municipios", label: "Municípios", icon: Building2 },
  { href: "/admin/administradores", label: "Administradores", icon: ShieldCheck },
  { href: "/admin/usuarios", label: "Usuários", icon: Users },
  { href: "/admin/logs", label: "Logs", icon: ScrollText },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Re-verificação no banco, independente do fast-path do middleware.
  const context = await getSessionContext();
  if (!context) redirect("/login");
  if (context.mustChangePassword) redirect("/trocar-senha");
  if (context.role !== "SUPER_ADMIN") redirect("/dashboard");

  return (
    <AppShell
      links={links}
      subtitle="Super Admin"
      title="Administração da plataforma"
      userName={context.fullName ?? context.email}
    >
      {children}
    </AppShell>
  );
}
