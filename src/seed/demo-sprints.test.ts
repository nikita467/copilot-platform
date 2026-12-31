import { describe, expect, it } from "vitest";

import { toLocalIsoDate } from "@/lib/date";
import { getSprintState } from "@/modules/sprints/sprint-state";
import { demoTaskId, DEMO_TASKS } from "@/seed/demo-data";
import { DEMO_EVENTS } from "@/seed/demo-events";
import { buildHistoryRows } from "@/seed/demo-history";
import { buildSprintRows, SPRINT_IDS } from "@/seed/demo-sprints";
import { buildEventRows } from "@/seed/seed";

/** Каждый день недели, раннее утро понедельника и поздний вечер воскресенья. */
const RUNS = [
  new Date(2026, 11, 28, 0, 5),
  ...Array.from({ length: 7 }, (_, day) => new Date(2026, 11, 28 + day, 12)),
  new Date(2027, 0, 3, 23, 55),
];

describe.each(RUNS)("демо-спринты, seed запущен %s", (now) => {
  const { sprints, tasks } = buildSprintRows(now);
  const [closed, current] = sprints;
  const history = buildHistoryRows(now);
  const events = [...history.events, ...buildEventRows(now, DEMO_EVENTS)];
  const ofSprint = (id: string) => tasks.filter(({ sprintId }) => sprintId === id);

  it("24-й закрыт, 25-й идёт и начинается сразу после него", () => {
    const stateOf = (row: typeof closed) =>
      getSprintState({ ...row, closedAt: row.closedAt ?? null }, toLocalIsoDate(now));
    expect([stateOf(closed), stateOf(current)]).toEqual(["closed", "active"]);
    expect(closed.endDate < current.startDate).toBe(true);
  });

  it("время не противоречит себе и журналу", () => {
    for (const { taskId, addedAt, removedAt } of tasks) {
      expect(addedAt! < now).toBe(true);
      if (removedAt) expect(removedAt > addedAt! && removedAt < now).toBe(true);
      const log = events.filter(({ entityId }) => entityId === taskId);
      const created = log.find(({ action }) => action === "created");
      if (created) expect(created.createdAt! < addedAt!, taskId).toBe(true);
      // Готовую задачу в спринт не добавляют.
      const done = log.find(({ after }) => after?.status === "done");
      if (done) expect(done.createdAt! > addedAt!, taskId).toBe(true);
    }
  });

  it("в 24-м не доделаны ровно две задачи, и обе перешли в 25-й", () => {
    const unfinished = ofSprint(SPRINT_IDS.closed).filter(({ taskId }) => {
      const done = history.events.find((e) => e.entityId === taskId && e.after?.status === "done");
      return !done || done.createdAt! > closed.closedAt!;
    });
    expect(unfinished.map(({ taskId }) => taskId)).toEqual([demoTaskId(111), demoTaskId(112)]);
    const next = ofSprint(SPRINT_IDS.current).map(({ taskId }) => taskId);
    for (const { taskId } of unfinished) expect(next).toContain(taskId);
  });
});

it("у каждой задачи «В работе» в журнале есть начало: без него день спринта врал бы", () => {
  const started = DEMO_EVENTS.filter(({ after }) => after?.status === "in_progress");
  for (const { id, title } of DEMO_TASKS.filter(({ status }) => status === "in_progress")) {
    expect(
      started.some(({ entityId }) => entityId === id),
      title,
    ).toBe(true);
  }
});

it("все задачи спринтов есть в демо-данных", () => {
  const ids = new Set([...DEMO_TASKS, ...buildHistoryRows(RUNS[1]).tasks].map(({ id }) => id));
  for (const { taskId } of buildSprintRows(RUNS[1]).tasks) expect(ids.has(taskId)).toBe(true);
});
