/** Agrupamentos de datas para os gráficos dos dashboards (SVG server-side). */

export type ChartPoint = { label: string; value: number };

const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "America/Sao_Paulo" });
const dayLabel = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

/** Últimos `months` meses (incluindo o atual), preenchendo meses sem dados com 0. */
export function groupByMonth(dates: Date[], months: number, now: Date = new Date()): ChartPoint[] {
  const buckets: { key: string; label: string; value: number }[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const ref = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${ref.getFullYear()}-${ref.getMonth()}`;
    const label = `${monthLabel.format(ref).replace(".", "")}/${String(ref.getFullYear()).slice(2)}`;
    buckets.push({ key, label, value: 0 });
  }
  const index = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const date of dates) {
    const bucket = index.get(`${date.getFullYear()}-${date.getMonth()}`);
    if (bucket) bucket.value += 1;
  }
  return buckets.map(({ label, value }) => ({ label, value }));
}

/** Últimos `days` dias (incluindo hoje), preenchendo dias sem dados com 0. */
export function groupByDay(dates: Date[], days: number, now: Date = new Date()): ChartPoint[] {
  const buckets: { key: string; label: string; value: number }[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const ref = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${ref.getFullYear()}-${ref.getMonth()}-${ref.getDate()}`;
    buckets.push({ key, label: dayLabel.format(ref), value: 0 });
  }
  const index = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const date of dates) {
    const bucket = index.get(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`);
    if (bucket) bucket.value += 1;
  }
  return buckets.map(({ label, value }) => ({ label, value }));
}
