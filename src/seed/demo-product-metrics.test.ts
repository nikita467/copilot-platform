import { describe, expect, it, vi } from "vitest";

import { getWeekStart } from "@/lib/date";
import { calculateProductMetrics } from "@/modules/metrics/product-metrics";
import {
  METRIC_PRODUCTS,
  type MetricProduct,
  type ProductMetricKey,
} from "@/modules/metrics/types";
import { toWeeklyConversion } from "@/modules/metrics/weekly-conversion";
import {
  buildProductMetricRows,
  DEMO_METRIC_DAY_IDS,
  DEMO_METRIC_MONTH_IDS,
} from "@/seed/demo-product-metrics";

const NOW = new Date(2026, 11, 15, 12);

function weekly(now: Date, today: string, product: MetricProduct) {
  const days = buildProductMetricRows(now)
    .days.filter((row) => row.product === product && row.day < getWeekStart(today))
    .map((row) => ({ day: row.day, opened: row.openedCount, succeeded: row.succeededCount }));
  return toWeeklyConversion(days).map(({ weekStart, value }) => [weekStart, value]);
}

describe("демо-метрики продуктов", () => {
  it.each([
    ["понедельник", new Date(2026, 11, 14, 9), "2026-12-14"],
    ["вторник", NOW, "2026-12-15"],
    ["воскресенье", new Date(2026, 11, 20, 23, 59), "2026-12-20"],
  ])("платежи: прошлая неделя упала с 62%% до 51%% — %s", (_day, now, today) => {
    expect(weekly(now, today, "payments").slice(0, 4)).toEqual([
      ["2026-12-07", 51],
      ["2026-11-30", 62],
      ["2026-11-23", 62],
      ["2026-11-16", 62],
    ]);
  });

  it("переводы: конверсия не падала", () => {
    const values = weekly(NOW, "2026-12-15", "transfers").map(([, value]) => value);
    expect(values.slice(0, 4)).toEqual([78, 78, 78, 78]);
  });

  it("один и тот же момент даёт одни и те же строки, без случайных чисел", () => {
    const random = vi.spyOn(Math, "random");
    expect(buildProductMetricRows(NOW)).toEqual(buildProductMetricRows(NOW));
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });

  it.each(METRIC_PRODUCTS)("%s: 24 полных месяца и текущий, день за днём", (product) => {
    const { days, audience } = buildProductMetricRows(NOW);
    const own = days.filter((row) => row.product === product);
    expect(own[0].day).toBe("2024-12-01");
    expect(own.at(-1)?.day).toBe("2026-12-15");
    expect(new Set(own.map((row) => row.day)).size).toBe(745);
    expect(own).toHaveLength(745);
    expect(audience.filter((row) => row.product === product)).toHaveLength(25);
  });

  it.each([NOW, new Date(2026, 11, 15, 0, 0), new Date(2028, 2, 31, 23, 59)])(
    "воронка не противоречит себе, а все id удалит следующий seed: %s",
    (now) => {
      const { days, audience } = buildProductMetricRows(now);
      const dayIds = new Set<string | undefined>(DEMO_METRIC_DAY_IDS);
      for (const row of days) {
        expect(row.succeededCount).toBeGreaterThanOrEqual(0);
        expect(row.submittedCount).toBeGreaterThanOrEqual(row.succeededCount);
        expect(row.openedCount).toBeGreaterThanOrEqual(row.submittedCount);
        expect(Number.isInteger(row.succeededCount)).toBe(true);
        expect(dayIds.has(row.id)).toBe(true);
      }
      expect(audience.every((row) => DEMO_METRIC_MONTH_IDS.includes(row.id ?? ""))).toBe(true);
    },
  );

  it("сегодня в полдень — половина дня", () => {
    const at = (hour: number) =>
      buildProductMetricRows(new Date(2026, 11, 15, hour)).days.find(
        (row) => row.product === "payments" && row.day === "2026-12-15",
      )?.openedCount;
    expect(at(0)).toBe(0);
    expect(at(12)).toBe(5700);
  });
});

/** Значения метрики за последние восемь недель, как на дашборде: по семь полных дней до вчера. */
function lastWeeks(now: Date, product: MetricProduct, key: ProductMetricKey): number[] {
  const days = buildProductMetricRows(now)
    .days.filter((row) => row.product === product)
    .slice(0, -1);
  return Array.from({ length: 8 }, (_, week) => {
    const rows = days.slice(days.length - 7 * (week + 1), days.length - 7 * week);
    const sum = (pick: (row: (typeof rows)[number]) => number) =>
      rows.reduce((total, row) => total + pick(row), 0);
    const totals = {
      days: 7,
      opened: sum((row) => row.openedCount),
      submitted: sum((row) => row.submittedCount),
      succeeded: sum((row) => row.succeededCount),
      amountRub: sum((row) => row.amountRub),
      refunded: sum((row) => row.refundedCount ?? 0),
      fastCredited: sum((row) => row.fastCreditedCount ?? 0),
    };
    return (
      calculateProductMetrics(product, totals, null).find((metric) => metric.key === key)?.value ??
      NaN
    );
  });
}

describe("недели отличаются друг от друга, но немного", () => {
  // Своя граница на каждую метрику: дальше неё колебание уже не выглядело бы обычным.
  it.each<[MetricProduct, ProductMetricKey, number, number]>([
    ["payments", "failed", 3.6, 4.4],
    ["payments", "refunded", 1, 1.4],
    ["payments", "averageAmount", 1813, 1887],
    ["transfers", "failed", 2.6, 3.4],
    ["transfers", "fastCredited", 93, 95],
    ["transfers", "averageAmount", 4214, 4386],
  ])("%s, %s", (product, key, min, max) => {
    // Любой день недели: от него зависит, как семь дней до вчера ложатся на календарные недели.
    for (let date = 14; date <= 20; date++) {
      const values = lastWeeks(new Date(2026, 11, date, 12), product, key);
      expect(new Set(values).size, `${date} декабря: ${values}`).toBeGreaterThanOrEqual(3);
      expect(Math.min(...values)).toBeGreaterThanOrEqual(min);
      expect(Math.max(...values)).toBeLessThanOrEqual(max);
    }
  });
});
