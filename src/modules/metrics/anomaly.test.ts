import { describe, expect, it } from "vitest";

import { shiftIsoDate } from "@/lib/date";
import { checkMetrics } from "@/modules/metrics/anomaly";
import type { DailyTotals, MetricCheck, MonitoredMetricKey } from "@/modules/metrics/types";
import { buildProductMetricRows } from "@/seed/demo-product-metrics";

const TODAY = "2026-12-15";
const YESTERDAY = "2026-12-14";

/** День платежей с нужной конверсией и долей отказов, в процентах. */
function payments(day: string, conversion: number, failed = 4): DailyTotals {
  const succeeded = conversion * 100;
  const submitted = succeeded / (1 - failed / 100);
  return {
    product: "payments",
    day,
    days: 1,
    opened: 10_000,
    submitted,
    succeeded,
    amountRub: 0,
    refunded: succeeded * 0.01,
    fastCredited: 0,
  };
}

/** Те же дни недели раньше: первое значение — неделю назад, второе — две. */
const past = (values: number[], failed = 4) =>
  values.map((value, index) => payments(shiftIsoDate(YESTERDAY, -7 * (index + 1)), value, failed));

const flat = (value: number, weeks = 8) => past(Array.from({ length: weeks }, () => value));

const find = (days: DailyTotals[], key: MonitoredMetricKey = "conversion", today = TODAY) =>
  checkMetrics(days, today).find((check) => check.key === key);

describe("правило аномалии", () => {
  it("вчера заметно ниже обычного — аномалия", () => {
    expect(find([payments(YESTERDAY, 51), ...flat(62)])).toEqual({
      product: "payments",
      key: "conversion",
      day: YESTERDAY,
      value: 51,
      usual: 62,
      change: -11,
      isAnomaly: true,
    });
  });

  it("граница: ровно 3 пункта — нет, 3,1 — да", () => {
    expect(find([payments(YESTERDAY, 59), ...flat(62)])?.isAnomaly).toBe(false);
    expect(find([payments(YESTERDAY, 58.9), ...flat(62)])?.isAnomaly).toBe(true);
  });

  it("метрика и так сильно колеблется — такое же отклонение не аномалия", () => {
    const noisy = past([57, 67, 58, 66, 57, 67, 58, 66]);
    expect(find([payments(YESTERDAY, 51), ...noisy])).toMatchObject({
      usual: 62,
      isAnomaly: false,
    });
  });

  it("одна неудачная неделя в прошлом обычный уровень не сдвигает", () => {
    const history = past([51, 62, 62, 62, 62, 62, 62, 62]);
    expect(find([payments(YESTERDAY, 51), ...history])).toMatchObject({
      usual: 62,
      isAnomaly: true,
    });
  });

  it("стало лучше — не сообщаем", () => {
    expect(find([payments(YESTERDAY, 75), ...flat(62)])?.isAnomaly).toBe(false);
  });

  it("отказы с 4% до 4,9% — аномалия, хотя это меньше одного пункта", () => {
    const check = find([payments(YESTERDAY, 62, 4.9), ...flat(62)], "failed");
    expect(check).toMatchObject({ value: 4.9, usual: 4, change: 0.9, isAnomaly: true });
    expect(find([payments(YESTERDAY, 62, 4.5), ...flat(62)], "failed")?.isAnomaly).toBe(false);
  });
});

describe("когда сравнивать не с чем", () => {
  it("истории меньше шести недель — обычного уровня нет", () => {
    expect(find([payments(YESTERDAY, 51), ...flat(62, 5)])).toMatchObject({
      usual: null,
      isAnomaly: false,
    });
    expect(find([payments(YESTERDAY, 51), ...flat(62, 6)])?.isAnomaly).toBe(true);
  });

  it("сегодняшний день не проверяем: он не закончился", () => {
    const check = find([payments(TODAY, 10), payments(YESTERDAY, 62), ...flat(62)]);
    expect(check).toMatchObject({ day: YESTERDAY, isAnomaly: false });
  });

  it("последние данные недельной давности ещё проверяем, старше — уже нет", () => {
    const days = [payments(YESTERDAY, 51), ...flat(62)];
    expect(find(days, "conversion", "2026-12-21")?.isAnomaly).toBe(true);
    expect(find(days, "conversion", "2026-12-22")).toBeUndefined();
    expect(checkMetrics([], TODAY)).toEqual([]);
  });

  it("в этот день не было ни одного открытия — доли нет, проверки тоже", () => {
    const empty = { ...payments(YESTERDAY, 0), opened: 0, submitted: 0 };
    expect(checkMetrics([empty, ...flat(62)], TODAY)).toEqual([]);
  });
});

it.each([14, 15, 16, 17, 18, 19, 20])(
  "демо-данные, запуск %i декабря: аномалия одна — конверсия платежей",
  (date) => {
    const rows = buildProductMetricRows(new Date(2026, 11, date, 12)).days;
    const days = rows.map((row) => ({
      product: row.product,
      day: row.day,
      days: 1,
      opened: row.openedCount,
      submitted: row.submittedCount,
      succeeded: row.succeededCount,
      amountRub: row.amountRub,
      refunded: row.refundedCount ?? 0,
      fastCredited: row.fastCreditedCount ?? 0,
    }));
    const anomalies = (today: string): Partial<MetricCheck>[] =>
      checkMetrics(days, today)
        .filter(({ isAnomaly }) => isAnomaly)
        .map(({ product, key }) => ({ product, key }));
    const only = [{ product: "payments", key: "conversion" }];
    expect(anomalies(`2026-12-${date}`)).toEqual(only);
    // На следующий день последний день в базе оборван на времени seed: ложной тревоги нет.
    expect(anomalies(`2026-12-${date + 1}`)).toEqual(only);
  },
);
