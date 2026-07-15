import Link from "next/link";

/**
 * Paginação server-side via URL (padrão do Radar): os filtros atuais são
 * preservados no query string e só a página muda.
 */
export function Pagination({
  page,
  pageCount,
  pathname,
  params,
}: {
  page: number;
  pageCount: number;
  pathname: string;
  params: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Paginação" className="mt-4 flex items-center justify-end gap-2">
      <span className="text-sm text-slate-500">Página {page} de {pageCount}</span>
      {page > 1 && <Link className="btn-secondary" href={{ pathname, query: { ...params, page: page - 1 } }}>Anterior</Link>}
      {page < pageCount && <Link className="btn-secondary" href={{ pathname, query: { ...params, page: page + 1 } }}>Próxima</Link>}
    </nav>
  );
}
