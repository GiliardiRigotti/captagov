import Link from "next/link";
import { Landmark, LogOut } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type AppShellLink = { href: string; label: string; icon: LucideIcon };

export function AppShell({
  children,
  links,
  title,
  subtitle,
  userName,
}: {
  children: React.ReactNode;
  links: AppShellLink[];
  title: string;
  subtitle: string;
  userName?: string | null;
}) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="border-r bg-navy px-4 py-5 text-white lg:flex lg:flex-col">
        <Link href={links[0]?.href ?? "/"} className="flex items-center gap-2 px-2 text-lg font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-teal"><Landmark size={19} /></span>
          CaptaGov
        </Link>
        <nav aria-label="Área de trabalho" className="mt-8 flex gap-2 overflow-x-auto lg:flex-col">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-200 hover:bg-white/10 hover:text-white"
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-8 border-t border-white/10 pt-5 lg:mt-auto">
          <form action="/auth/signout" method="post">
            <button className="flex items-center gap-3 px-3 py-2 text-sm text-slate-300"><LogOut size={17} />Sair</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0">
        <header className="flex items-center justify-between gap-4 border-b bg-white px-6 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{subtitle}</p>
            <p className="font-semibold text-navy">{title}</p>
          </div>
          {userName && <p className="hidden shrink-0 text-sm text-slate-600 sm:block">{userName}</p>}
        </header>
        <div className="p-5 sm:p-8">{children}</div>
      </main>
    </div>
  );
}
