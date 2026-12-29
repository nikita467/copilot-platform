import { expect, it } from "vitest";

import { buildTrend } from "@/modules/metrics/trend";

const latest = { value: 56.9, weekStart: "2026-12-07" };

it("изменение к прошлой неделе — без хвоста двоичных дробей", () => {
  const previous = { value: 62, weekStart: "2026-11-30" };
  expect(buildTrend([latest, previous])).toEqual({ latest, previous, change: -5.1 });
});

it("неделя пропущена или она одна — сравнивать не с чем", () => {
  const alone = { latest, previous: null, change: null };
  expect(buildTrend([latest, { value: 62, weekStart: "2026-11-23" }])).toEqual(alone);
  expect(buildTrend([latest])).toEqual(alone);
});

it("данных нет", () => {
  expect(buildTrend([])).toBeNull();
});
