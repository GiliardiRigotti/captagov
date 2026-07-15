import { describe, expect, it } from "vitest";
import { groupByDay, groupByMonth } from "./charts";

describe("groupByMonth", () => {
  const now = new Date(2026, 6, 14); // 14/jul/2026

  it("preenche meses vazios com zero e conta na posição certa", () => {
    const dates = [new Date(2026, 6, 1), new Date(2026, 6, 10), new Date(2026, 4, 3)];
    const result = groupByMonth(dates, 4, now);
    expect(result).toHaveLength(4);
    expect(result.map((point) => point.value)).toEqual([0, 1, 0, 2]);
    expect(result[3].label).toMatch(/jul\/26/);
  });

  it("ignora datas fora da janela", () => {
    const result = groupByMonth([new Date(2025, 0, 1)], 3, now);
    expect(result.every((point) => point.value === 0)).toBe(true);
  });
});

describe("groupByDay", () => {
  const now = new Date(2026, 6, 14);

  it("conta acessos por dia dentro da janela", () => {
    const dates = [new Date(2026, 6, 14, 8), new Date(2026, 6, 14, 19), new Date(2026, 6, 12)];
    const result = groupByDay(dates, 3, now);
    expect(result.map((point) => point.value)).toEqual([1, 0, 2]);
    expect(result[2].label).toBe("14/07");
  });
});
