import { describe, expect, it } from "vitest";

import { toLocalIsoDate } from "@/lib/date";
import type { StatusChange } from "@/modules/audit/types";
import { calculateDelivery } from "@/modules/delivery/calculate";
import { getReportStart } from "@/modules/reports/weekly-activity";
import { DEMO_TASKS } from "@/seed/demo-data";
import { DEMO_EVENTS } from "@/seed/demo-events";
import { buildHistoryRows } from "@/seed/demo-history";

/** Каждый день недели и раннее утро понедельника: метрики не должны зависеть от дня запуска. */
const RUNS = [
  new Date(2026, 11, 28, 7, 30),
  ...Array.from({ length: 7 }, (_, day) => new Date(2026, 11, 28 + day, 12)),
];

function toChanges(now: Date): StatusChange[] {
  return buildHistoryRows(now)
    .events.map(({ entityId, after, createdAt }) => ({
      entityId,
      status: String(after?.status),
      at: createdAt as Date,
    }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

describe("выдуманная история «Кварты»", () => {
  it("id не пересекаются с другими демо-задачами и событиями", () => {
    const { tasks, events } = buildHistoryRows(RUNS[1]);
    const ids = [...DEMO_TASKS, ...DEMO_EVENTS, ...tasks, ...events].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(RUNS)("даёт одни и те же метрики, когда бы ни запустили seed: %s", (now) => {
    const { tasks } = buildHistoryRows(now);
    const items = [...tasks, ...DEMO_TASKS].map(({ id, status, estimateHours }) => ({
      id: String(id),
      status: status ?? "todo",
      estimateHours: estimateHours ?? null,
    }));
    const metrics = calculateDelivery(items, toChanges(now), toLocalIsoDate(now));
    expect(metrics.weeks.map(({ hours }) => hours)).toEqual([22, 30, 18, 28, 34, 24]);
    expect(metrics.cycleTime?.count).toBe(12);
    expect(metrics.cycleTime?.medianDays).toBeCloseTo(4.5, 1);
    expect(metrics.forecast).toMatchObject({ kind: "range", from: 4, to: 5, remainingHours: 106 });
  });

  it.each(RUNS)("не попадает в недельный отчёт: %s", (now) => {
    const since = getReportStart(now).getTime();
    for (const { at } of toChanges(now)) expect(at.getTime()).toBeLessThan(since);
  });
});
