import { describe, expect, it } from "vitest";

import {
  getFactsAt,
  getSprintTotals,
  toSprintTaskView,
  type SprintTaskSource,
  type TaskChange,
} from "@/modules/sprints/sprint-tasks";

const CLOSED_AT = new Date(2026, 11, 18, 15);
const change = (day: number, before: Record<string, unknown>): TaskChange => ({
  entityId: "t1",
  createdAt: new Date(2026, 11, day, 12),
  before,
});

describe("getFactsAt", () => {
  const now = { status: "done", estimateHours: 12 } as const;

  it("откатывает к самому раннему изменению после этого времени, в любом порядке", () => {
    const changes = [
      change(22, { status: "review" }),
      change(20, { status: "in_progress", estimateHours: 8 }),
      change(17, { status: "todo" }),
    ];
    expect(getFactsAt(now, changes, CLOSED_AT)).toEqual({
      status: "in_progress",
      estimateHours: 8,
    });
  });

  it("не меняли — как сейчас; оценки не было — null", () => {
    expect(getFactsAt(now, [change(17, { status: "todo" })], CLOSED_AT)).toEqual(now);
    expect(getFactsAt(now, [change(19, { estimateHours: null })], CLOSED_AT)).toEqual({
      status: "done",
      estimateHours: null,
    });
  });
});

describe("toSprintTaskView", () => {
  const task: SprintTaskSource = {
    id: "st1",
    taskId: "t1",
    title: "Экран оплаты",
    assigneeName: "Алина",
    status: "done",
    estimateHours: 12,
    dueDate: "2026-12-10",
    addedAt: new Date(2026, 11, 7, 23, 50),
  };
  const sprint = { startDate: "2026-12-07", closedAt: null };
  const TODAY = "2026-12-15";

  it("закрытый спринт помнит, что задачу не доделали, даже если её закрыли потом", () => {
    const changes = [change(20, { status: "in_progress" })];
    const view = toSprintTaskView({ ...sprint, closedAt: CLOSED_AT }, task, changes, TODAY);
    // Срок прошёл, но «Просрочено» — про сегодня, а не про закрытый спринт.
    expect(view).toMatchObject({ displayStatus: "in_progress", unfinished: true });
    expect(toSprintTaskView(sprint, task, changes, TODAY)).toMatchObject({
      status: "done",
      unfinished: false,
    });
  });

  it("открытый спринт: просроченная задача так и подписана", () => {
    expect(toSprintTaskView(sprint, { ...task, status: "todo" }, [], TODAY)).toMatchObject({
      displayStatus: "overdue",
      unfinished: false,
    });
  });

  it("«по ходу» — со второго дня, первый день ещё план", () => {
    const addedOn = (day: number) =>
      toSprintTaskView(sprint, { ...task, addedAt: new Date(2026, 11, day, 0, 5) }, [], TODAY);
    expect(toSprintTaskView(sprint, task, [], TODAY).addedLater).toBe(false);
    expect(addedOn(4).addedLater).toBe(false);
    expect(addedOn(8).addedLater).toBe(true);
  });
});

it("итоги: задача без оценки входит в число, но не в часы", () => {
  expect(
    getSprintTotals([
      { status: "done", estimateHours: 4.5 },
      { status: "done", estimateHours: null },
      { status: "todo", estimateHours: 10 },
    ]),
  ).toEqual({ tasks: 3, done: 2, hours: 14.5, doneHours: 4.5, unestimated: 1 });
  expect(getSprintTotals([])).toEqual({
    tasks: 0,
    done: 0,
    hours: 0,
    doneHours: 0,
    unestimated: 0,
  });
});
