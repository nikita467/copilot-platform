import { expect, it } from "vitest";

import { buildMetricRows } from "@/seed/demo-metrics";

it.each([
  ["понедельник", "2026-12-14"],
  ["вторник", "2026-12-15"],
  ["воскресенье", "2026-12-20"],
])("последняя неделя — полная прошлая: %s", (_day, today) => {
  const rows = buildMetricRows(today).map(({ value, weekStart }) => [weekStart, value]);
  expect(rows).toEqual([
    ["2026-11-16", 62],
    ["2026-11-23", 62],
    ["2026-11-30", 62],
    ["2026-12-07", 51],
  ]);
});
