import { describe, expect, it } from "vitest";

import { DEMO_TASKS, DEMO_TEAM, type DemoTask } from "@/seed/demo-data";
import { DEMO_EVENTS } from "@/seed/demo-events";
import { buildEventRows } from "@/seed/seed";

describe("демо-события журнала «Кварты»", () => {
  it("13 событий с уникальными id, не совпадающими с другими демо-записями", () => {
    expect(DEMO_EVENTS).toHaveLength(13);
    const ids = [...DEMO_TEAM, ...DEMO_TASKS, ...DEMO_EVENTS].map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("автор — участник команды, сущность — демо-задача", () => {
    const memberIds = new Set(DEMO_TEAM.map((m) => m.id));
    const taskIds = new Set(DEMO_TASKS.map((t) => t.id));
    for (const event of DEMO_EVENTS) {
      expect(memberIds.has(event.actorMemberId)).toBe(true);
      expect(event.entityType).toBe("task");
      expect(taskIds.has(event.entityId)).toBe(true);
    }
  });

  it("есть события и людей, и ассистента", () => {
    const actorTypes = new Set(DEMO_EVENTS.map((e) => e.actorType));
    expect(actorTypes).toEqual(new Set(["human", "assistant"]));
  });

  it("«до» и «после» подходят к действию", () => {
    for (const { action, before, after } of DEMO_EVENTS) {
      expect(before === null, action).toBe(action === "created");
      expect(after === null, action).toBe(action === "deleted");
    }
  });

  it("последнее значение каждого поля в журнале совпадает с задачей", () => {
    // Идём от старых событий к новым: в конце в latest — последнее значение каждого поля.
    const latest = new Map<string, Record<string, unknown>>();
    for (const event of [...DEMO_EVENTS].sort((a, b) => b.hoursAgo - a.hoursAgo)) {
      latest.set(event.entityId, { ...latest.get(event.entityId), ...event.after });
    }
    for (const [taskId, fields] of latest) {
      const task = DEMO_TASKS.find((t) => t.id === taskId) as DemoTask;
      for (const [field, value] of Object.entries(fields)) {
        expect(task[field as keyof DemoTask], `${task.title}: ${field}`).toEqual(value);
      }
    }
  });

  it("время событий отсчитывается от запуска seed", () => {
    const now = new Date("2026-12-04T12:00:00Z");
    const rows = buildEventRows(now);
    expect(rows[0].createdAt).toEqual(new Date("2026-12-01T12:00:00Z"));
    expect(rows.every((row) => row.createdAt instanceof Date && row.createdAt < now)).toBe(true);
  });
});
