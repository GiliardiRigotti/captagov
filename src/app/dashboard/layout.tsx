import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (isSupabaseConfigured()) { const supabase = await createClient(); const { data } = await supabase.auth.getUser(); if (!data.user) redirect("/login"); }
  return <AppShell>{children}</AppShell>;
}
