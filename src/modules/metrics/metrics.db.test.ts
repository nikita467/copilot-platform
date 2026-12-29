import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import {
  productDailyStats,
  productMonthlyAudience,
  type NewProductDailyStats,
} from "@/modules/metrics/schema";
import { METRIC_PERIODS } from "@/modules/metrics/period";
import { getConversionTrend, getMetricChecks, getProductMetrics } from "@/modules/metrics/service";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const NOW = new Date(2026, 11, 15, 12);

beforeAll(async () => {
  await seedDemoDataForTests(getDb(), NOW);
});
afterAll(closeDb);

describe("конверсия за последнюю полную неделю", () => {
  it("у каждого продукта своя", async () => {
    expect(await getConversionTrend("payments", "2026-12-15")).toEqual({
      latest: { value: 51, weekStart: "2026-12-07" },
      previous: { value: 62, weekStart: "2026-11-30" },
      change: -11,
    });
    expect(await getConversionTrend("transfers", "2026-12-15")).toMatchObject({
      latest: { value: 78 },
      change: 0,
    });
  });

  it("seed запускали давно: последняя полная неделя с данными, оборванная не входит", async () => {
    expect(await getConversionTrend("payments", "2027-02-01")).toMatchObject({
      latest: { value: 51, weekStart: "2026-12-07" },
      change: -11,
    });
  });

  it("данных до этой даты нет — null", async () => {
    expect(await getConversionTrend("payments", "2020-01-01")).toBeNull();
  });
});

describe("метрики продуктов за период", () => {
  it("за любой период есть оба продукта, а сравнение — везде, кроме «сегодня»", async () => {
    for (const period of METRIC_PERIODS) {
      const { products, totalDays } = await getProductMetrics(period, "2026-12-15");
      expect(products.map(({ product }) => product)).toEqual(["payments", "transfers"]);
      for (const { days, metrics, perPerson } of products) {
        expect(days, period).toBe(totalDays);
        const values = [...metrics, ...(perPerson ?? [])];
        expect(
          values.every(({ value }) => value !== null),
          period,
        ).toBe(true);
        expect(values.every(({ change }) => (change === null) === (period === "today"))).toBe(true);
      }
    }
  });

  it("неделя после падения: конверсия платежей ниже прошлой, у переводов почти та же", async () => {
    const { products } = await getProductMetrics("week", "2026-12-14");
    const conversions = products.map(({ metrics }) => metrics[0]);
    expect(conversions[0]).toEqual({ key: "conversion", value: 51, change: -11 });
    expect(conversions[1]).toEqual({ key: "conversion", value: 78, change: 0 });
  });

  it("seed запускали вчера: за сегодня данных нет, неделя полная", async () => {
    const today = await getProductMetrics("today", "2026-12-16");
    expect(today.products.map(({ days, metrics }) => [days, metrics])).toEqual([
      [0, []],
      [0, []],
    ]);
    expect((await getProductMetrics("week", "2026-12-16")).products[0].days).toBe(7);
  });

  it("части дней нет — значение есть, сравнения нет", async () => {
    const { products, totalDays } = await getProductMetrics("week", "2026-12-18");
    expect([products[0].days, totalDays]).toEqual([5, 7]);
    expect(products[0].metrics.every(({ change }) => change === null)).toBe(true);
  });
});

it("проверка метрик: у платежей аномалия в конверсии, остальное в норме", async () => {
  const checks = await getMetricChecks("2026-12-15");
  expect(checks.map(({ product, key }) => `${product}:${key}`)).toEqual([
    "payments:conversion",
    "payments:failed",
    "payments:refunded",
    "transfers:conversion",
    "transfers:failed",
    "transfers:fastCredited",
  ]);
  expect(checks.filter(({ isAnomaly }) => isAnomaly)).toMatchObject([
    { key: "conversion", day: "2026-12-14", value: 51, usual: 61.8, change: -10.8 },
  ]);
});

describe("база не принимает невозможные цифры", () => {
  const day: NewProductDailyStats = {
    product: "payments",
    day: "2000-01-03",
    openedCount: 100,
    submittedCount: 60,
    succeededCount: 50,
    amountRub: 1000,
    refundedCount: 1,
  };

  it.each<[string, Partial<NewProductDailyStats>, string]>([
    ["успешных больше, чем отправленных", { succeededCount: 61 }, "funnel"],
    ["отправленных больше, чем открытий", { submittedCount: 101 }, "funnel"],
    ["сумма меньше нуля", { amountRub: -1 }, "amount"],
    ["возвратов больше, чем успешных", { refundedCount: 51 }, "own_metric"],
    ["у платежей нет возвратов", { refundedCount: null }, "own_metric"],
    ["у переводов возвраты", { product: "transfers", fastCreditedCount: 1 }, "own_metric"],
  ])("%s", async (_name, patch, constraint) => {
    await expect(
      getDb()
        .insert(productDailyStats)
        .values({ ...day, ...patch }),
    ).rejects.toMatchObject({ cause: { constraint: `product_daily_stats_${constraint}` } });
  });

  it("месяц записан не первым числом", async () => {
    await expect(
      getDb()
        .insert(productMonthlyAudience)
        .values({ product: "payments", monthStart: "2000-01-02", activePeople: 1 }),
    ).rejects.toMatchObject({ cause: { constraint: "product_monthly_audience_first_day" } });
  });
});
