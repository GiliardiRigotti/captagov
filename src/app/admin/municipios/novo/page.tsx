import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MunicipalityForm } from "@/components/admin/municipality-form";
import { createMunicipality } from "../actions";

export const metadata: Metadata = { title: "Novo município" };

export default function NovoMunicipioPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/admin/municipios" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft size={16} />Voltar para municípios
      </Link>
      <h1 className="mt-3 text-3xl font-bold text-navy">Novo município</h1>
      <p className="mt-2 text-sm text-slate-600">
        O município é criado com as 8 secretarias padrão e as fontes de dados oficiais. A primeira sincronização do
        Radar é disparada automaticamente após o cadastro.
      </p>
      <div className="mt-7">
        <MunicipalityForm action={createMunicipality} withAdminSection submitLabel="Cadastrar município" />
      </div>
    </div>
  );
}
