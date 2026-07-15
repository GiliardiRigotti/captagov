import type { ChartPoint } from "@/lib/charts";

/** Gráfico de barras horizontais server-side (sem lib), no design system. */
export function BarList({ title, items, emptyMessage }: { title: string; items: ChartPoint[]; emptyMessage?: string }) {
  const max = Math.max(...items.map((item) => item.value), 1);
  return (
    <div className="panel p-5">
      <h2 className="text-sm font-semibold text-navy">{title}</h2>
      {items.length ? (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] items-center gap-3 text-sm">
              <span className="truncate text-slate-600" title={item.label}>{item.label}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full rounded-full bg-teal" style={{ width: `${Math.max((item.value / max) * 100, item.value > 0 ? 3 : 0)}%` }} />
              </span>
              <span className="font-semibold tabular-nums text-navy">{item.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-500">{emptyMessage ?? "Sem dados ainda."}</p>
      )}
    </div>
  );
}
