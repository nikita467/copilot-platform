import { expect, it } from "vitest";

import { shiftIsoDate } from "@/lib/date";
import { explainFunnel } from "@/modules/metrics/funnel";
import type { DailyTotals, MetricCheck } from "@/modules/metrics/types";

const DAY = "2026-12-14";

const totals = (day: string, submitted: number, succeeded: number): DailyTotals => ({
  product: "payments",
  day,
  days: 1,
  opened: 1000,
  submitted,
  succeeded,
  amountRub: 0,
  refunded: 0,
  fastCredited: 0,
});

/** Обычно отправляют 640 из 1000, проходит 608 (95%), конверсия 60,8%. */
const HISTORY = Array.from({ length: 8 }, (_, week) =>
  totals(shiftIsoDate(DAY, -7 * (week + 1)), 640, 608),
);

const check = (patch: Partial<MetricCheck> = {}): MetricCheck => ({
  product: "payments",
  key: "conversion",
  day: DAY,
  value: 50,
  usual: 60.8,
  change: -10.8,
  isAnomaly: true,
  ...patch,
});

it("меньше отправляют — потеря на первом шаге", () => {
  expect(explainFunnel([totals(DAY, 540, 513), ...HISTORY], check())).toEqual({
    main: "submitted",
    steps: [
      { step: "submitted", value: 54, usual: 64, lost: 9.5 },
      { step: "succeeded", value: 95, usual: 95, lost: 0 },
    ],
  });
});

it("больше отказов — потеря на втором шаге", () => {
  expect(explainFunnel([totals(DAY, 640, 512), ...HISTORY], check())).toMatchObject({
    main: "succeeded",
    steps: [{ lost: 0 }, { value: 80, usual: 95, lost: 9.6 }],
  });
});

it("потери на двух шагах в сумме дают всё падение", () => {
  const funnel = explainFunnel([totals(DAY, 560, 476), ...HISTORY], check());
  const sum = funnel?.steps.reduce((total, { lost }) => total + lost, 0);
  expect(sum).toBeCloseTo(60.8 - 47.6, 1);
});

it("выросли отказы — это второй шаг, даже если отправлять стали ещё меньше", () => {
  const days = [totals(DAY, 400, 360), ...HISTORY];
  expect(explainFunnel(days, check({ key: "failed" }))?.main).toBe("succeeded");
});

it("не про воронку, нет дня или никто не открывал — null", () => {
  const days = [totals(DAY, 540, 513), ...HISTORY];
  expect(explainFunnel(days, check({ key: "refunded" }))).toBeNull();
  expect(explainFunnel(HISTORY, check())).toBeNull();
  expect(explainFunnel(days, check({ product: "transfers" }))).toBeNull();
  expect(explainFunnel([{ ...totals(DAY, 0, 0), opened: 0 }, ...HISTORY], check())).toBeNull();
});
