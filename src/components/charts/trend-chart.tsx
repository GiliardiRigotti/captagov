import type { ChartPoint } from "@/lib/charts";

/**
 * Gráfico de linha/área server-side em SVG puro (sem lib), nas cores do
 * design system. Cada ponto tem <title> nativo como tooltip.
 */
export function TrendChart({ title, points, hint }: { title: string; points: ChartPoint[]; hint?: string }) {
  const width = 560;
  const height = 160;
  const padX = 10;
  const padY = 14;
  const max = Math.max(...points.map((point) => point.value), 1);
  const stepX = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;
  const x = (index: number) => padX + index * stepX;
  const y = (value: number) => height - padY - (value / max) * (height - padY * 2);
  const line = points.map((point, index) => `${x(index)},${y(point.value)}`).join(" ");
  const area = points.length
    ? `${x(0)},${height - padY} ${line} ${x(points.length - 1)},${height - padY}`
    : "";
  const labelStep = Math.max(1, Math.ceil(points.length / 6));

  return (
    <div className="panel p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-navy">{title}</h2>
        {hint && <p className="text-xs text-slate-500">{hint}</p>}
      </div>
      {points.length ? (
        <>
          <svg viewBox={`0 0 ${width} ${height}`} className="mt-4 w-full" role="img" aria-label={title}>
            <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#dce5e3" strokeWidth="1" />
            <polygon points={area} fill="#087e75" opacity="0.08" />
            <polyline points={line} fill="none" stroke="#087e75" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {points.map((point, index) => (
              <circle key={`${point.label}-${index}`} cx={x(index)} cy={y(point.value)} r="3.5" fill="#087e75">
                <title>{`${point.label}: ${point.value}`}</title>
              </circle>
            ))}
          </svg>
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            {points.map((point, index) => (
              <span key={`${point.label}-${index}`} className={index % labelStep === 0 || index === points.length - 1 ? "" : "invisible"}>
                {point.label}
              </span>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-4 text-sm text-slate-500">Sem dados ainda.</p>
      )}
    </div>
  );
}
