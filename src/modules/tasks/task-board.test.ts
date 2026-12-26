import { describe, expect, it } from "vitest";

import { groupTasksByStatus } from "@/modules/tasks/task-board";
import { sortTasks, toTaskListItem, type TaskListSource } from "@/modules/tasks/task-list";
import type { TaskBoardColumn } from "@/modules/tasks/types";

const today = "2026-12-04";
const yesterday = "2026-12-03";

function task(overrides: Partial<TaskListSource> = {}) {
  const source: TaskListSource = {
    id: overrides.title ?? "t",
    title: "Задача",
    assigneeId: null,
    assigneeName: null,
    estimateHours: null,
    status: "todo",
    dueDate: null,
    riceReach: null,
    riceImpact: null,
    riceConfidence: null,
    riceEffort: null,
    ...overrides,
  };
  return toTaskListItem(source, today);
}

/** Колонки в виде «статус → названия задач»: так тесты короче и понятнее. */
const titlesByColumn = (columns: TaskBoardColumn[]) =>
  Object.fromEntries(columns.map((c) => [c.status, c.items.map((i) => i.title)]));

describe("groupTasksByStatus", () => {
  it("без задач — четыре пустые колонки в порядке доски", () => {
    const columns = groupTasksByStatus([]);
    expect(columns.map((c) => c.status)).toEqual(["todo", "in_progress", "review", "done"]);
    expect(columns.every((c) => c.items.length === 0)).toBe(true);
  });

  it("каждая задача попадает в колонку своего статуса", () => {
    const columns = groupTasksByStatus([
      task({ title: "А", status: "review" }),
      task({ title: "Б", status: "todo" }),
      task({ title: "В", status: "done" }),
      task({ title: "Г", status: "review" }),
    ]);
    expect(titlesByColumn(columns)).toEqual({
      todo: ["Б"],
      in_progress: [],
      review: ["А", "Г"],
      done: ["В"],
    });
  });

  it("просроченная задача остаётся в своей колонке и помечена «Просрочено»", () => {
    const columns = groupTasksByStatus([
      task({ title: "Горит", status: "in_progress", dueDate: yesterday }),
    ]);
    const [inProgress] = columns.filter((c) => c.status === "in_progress");
    expect(inProgress.items.map((i) => [i.title, i.displayStatus])).toEqual([["Горит", "overdue"]]);
  });

  it("готовая задача со сроком в прошлом не считается просроченной", () => {
    const columns = groupTasksByStatus([
      task({ title: "Сдано", status: "done", dueDate: yesterday }),
    ]);
    expect(columns[3].items[0].displayStatus).toBe("done");
  });

  it("каждая задача ровно в одной колонке", () => {
    const items = [
      task({ title: "А", status: "todo", dueDate: yesterday }),
      task({ title: "Б", status: "in_progress" }),
      task({ title: "В", status: "done" }),
    ];
    const total = groupTasksByStatus(items).reduce((sum, c) => sum + c.items.length, 0);
    expect(total).toBe(items.length);
  });

  it("сохраняет порядок внутри колонки: по RICE", () => {
    const rice = (reach: number) => ({
      riceReach: reach,
      riceImpact: 1,
      riceConfidence: 100,
      riceEffort: 1,
    });
    const sorted = sortTasks(
      [
        task({ title: "Мало", ...rice(10) }),
        task({ title: "Без оценки" }),
        task({ title: "Много", ...rice(500) }),
      ],
      "rice",
    );
    expect(groupTasksByStatus(sorted)[0].items.map((i) => i.title)).toEqual([
      "Много",
      "Мало",
      "Без оценки",
    ]);
  });

  it("сохраняет порядок внутри колонки: по сроку", () => {
    const sorted = sortTasks(
      [
        task({ title: "Позже", status: "review", dueDate: "2026-12-20" }),
        task({ title: "Без срока", status: "review" }),
        task({ title: "Раньше", status: "review", dueDate: "2026-12-10" }),
      ],
      "due",
    );
    expect(groupTasksByStatus(sorted)[2].items.map((i) => i.title)).toEqual([
      "Раньше",
      "Позже",
      "Без срока",
    ]);
  });
});
