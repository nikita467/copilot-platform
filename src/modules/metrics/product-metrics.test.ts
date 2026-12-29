import { describe, expect, it } from "vitest";

import {
  calculatePersonMetrics,
  calculateProductMetrics,
  toAmount,
} from "@/modules/metrics/product-metrics";
import type { PeriodTotals } from "@/modules/metrics/types";

const totals = (patch: Partial<PeriodTotals> = {}): PeriodTotals => ({
  days: 7,
  opened: 1000,
  submitted: 640,
  succeeded: 620,
  amountRub: 1_240_000,
  refunded: 31,
  fastCredited: 589,
  ...patch,
});

const byKey = (...args: Parameters<typeof calculateProductMetrics>) =>
  Object.fromEntries(calculateProductMetrics(...args).map(({ key, ...rest }) => [key, rest]));

describe("метрики за период", () => {
  it("доли — из сумм, их изменение — в процентных пунктах, остальное — в процентах", () => {
    const now = totals({ submitted: 531, succeeded: 510, amountRub: 1_071_000, refunded: 51 });
    expect(byKey("payments", now, totals())).toEqual({
      conversion: { value: 51, change: -11 },
      failed: { value: 4, change: 0.9 },
      operations: { value: 510, change: -17.7 },
      amount: { value: 1_071_000, change: -13.6 },
      averageAmount: { value: 2100, change: 5 },
      refunded: { value: 10, change: 5 },
    });
  });

  it("у переводов вместо возвратов — зачисленные за минуту", () => {
    const metrics = byKey("transfers", totals(), null);
    expect(metrics.fastCredited).toEqual({ value: 95, change: null });
    expect(metrics).not.toHaveProperty("refunded");
  });

  it("ни одного открытия: долей и среднего нет, а количество — ноль", () => {
    const empty = totals({
      opened: 0,
      submitted: 0,
      succeeded: 0,
      amountRub: 0,
      refunded: 0,
    });
    expect(byKey("payments", empty, totals())).toMatchObject({
      conversion: { value: null, change: null },
      failed: { value: null, change: null },
      operations: { value: 0, change: -100 },
      averageAmount: { value: null, change: null },
    });
  });

  it("раньше был ноль — изменения в процентах нет", () => {
    expect(toAmount("operations", 5, 0).change).toBeNull();
  });

  it("совсем маленькое изменение — ноль, а не «−0»", () => {
    expect(Object.is(toAmount("operations", 99_999, 100_000).change, 0)).toBe(true);
  });
});

describe("на человека в месяц", () => {
  const ranges = {
    months: 1,
    current: { from: "2026-11-01", to: "2026-11-30" },
    previous: { from: "2026-10-01", to: "2026-10-31" },
  };
  const november = { totals: totals({ days: 30 }), people: 100, months: 1 };
  const october = { totals: totals({ days: 31, opened: 800 }), people: 100, months: 1 };

  it("делит открытия и операции на активных людей", () => {
    expect(calculatePersonMetrics(ranges, november, october)).toEqual([
      { key: "openingsPerPerson", value: 10, change: 25 },
      { key: "operationsPerPerson", value: 6.2, change: 0 },
    ]);
  });

  it("в прошлом месяце не хватает дня — значение есть, сравнения нет", () => {
    const partial = { ...october, totals: totals({ days: 30 }) };
    expect(calculatePersonMetrics(ranges, november, partial)[0]).toMatchObject({
      value: 10,
      change: null,
    });
  });

  it.each([
    ["не хватает дня", { ...november, totals: totals({ days: 29 }) }],
    ["нет данных за дни", { ...november, totals: null }],
    ["нет числа людей", { ...november, people: 0, months: 0 }],
  ])("%s — считать нельзя", (_name, now) => {
    expect(calculatePersonMetrics(ranges, now, october)[0]).toMatchObject({
      value: null,
      change: null,
    });
  });
});
