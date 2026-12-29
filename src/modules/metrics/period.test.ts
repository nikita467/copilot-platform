import { expect, it } from "vitest";

import { getMonthRanges, getPeriodRange, METRIC_PERIODS } from "@/modules/metrics/period";
import { countDays } from "@/modules/metrics/product-metrics";

const TODAY = "2026-12-15";

it("сегодня — один день без сравнения", () => {
  expect(getPeriodRange("today", TODAY)).toEqual({
    current: { from: TODAY, to: TODAY },
    previous: null,
  });
});

it("неделя — семь полных дней до вчера и семь перед ними", () => {
  expect(getPeriodRange("week", TODAY)).toEqual({
    current: { from: "2026-12-08", to: "2026-12-14" },
    previous: { from: "2026-12-01", to: "2026-12-07" },
  });
});

it.each([
  ["yesterday", 1],
  ["week", 7],
  ["month", 30],
  ["quarter", 90],
  ["year", 365],
] as const)("%s: оба отрезка одной длины (%i) и идут подряд", (period, days) => {
  const { current, previous } = getPeriodRange(period, TODAY);
  expect(countDays(current)).toBe(days);
  expect(previous && countDays(previous)).toBe(days);
  expect(previous && countDays({ from: previous.from, to: current.to })).toBe(days * 2);
});

it("на человека считаем за полные календарные месяцы", () => {
  expect(getMonthRanges("month", TODAY)).toEqual({
    months: 1,
    current: { from: "2026-11-01", to: "2026-11-30" },
    previous: { from: "2026-10-01", to: "2026-10-31" },
  });
  expect(getMonthRanges("year", "2026-03-01")).toEqual({
    months: 12,
    current: { from: "2025-03-01", to: "2026-02-28" },
    previous: { from: "2024-03-01", to: "2025-02-28" },
  });
});

it("период короче месяца — на человека не считаем", () => {
  const withMonths = METRIC_PERIODS.filter((period) => getMonthRanges(period, TODAY) !== null);
  expect(withMonths).toEqual(["month", "quarter", "year"]);
});
