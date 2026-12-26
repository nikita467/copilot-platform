import { describe, expect, it } from "vitest";

import { shiftIsoDate } from "@/lib/date";
import {
  filterTasksByAssignee,
  filterTasksByStatus,
  sortTasks,
  toTaskListItem,
  type TaskListSource,
} from "@/modules/tasks/task-list";
import type { TaskListItem } from "@/modules/tasks/types";
import { DEMO_TASKS, DEMO_TEAM } from "@/seed/demo-data";

const today = "2026-12-04";
const yesterday = "2026-12-03";

function source(overrides: Partial<TaskListSource> = {}): TaskListSource {
  return {
    id: "t",
    title: "Задача",
    assigneeId: null,
    assigneeName: "Алина",
    estimateHours: 8,
    status: "todo",
    dueDate: null,
    riceReach: null,
    riceImpact: null,
    riceConfidence: null,
    riceEffort: null,
    ...overrides,
  };
}

function item(overrides: Partial<TaskListItem> = {}): TaskListItem {
  return {
    id: "t",
    title: "Задача",
    assigneeId: null,
    assigneeName: null,
    estimateHours: null,
    dueDate: null,
    riceScore: null,
    status: "todo",
    displayStatus: "todo",
    ...overrides,
  };
}

const titles = (items: TaskListItem[]) => items.map((i) => i.title);

describe("toTaskListItem: «Просрочено» из срока", () => {
  it("срок вчера и задача не готова — «Просрочено»", () => {
    expect(toTaskListItem(source({ dueDate: yesterday }), today).displayStatus).toBe("overdue");
  });

  it("срок вчера, но задача готова — «Готово»", () => {
    const task = source({ status: "done", dueDate: yesterday });
    expect(toTaskListItem(task, today).displayStatus).toBe("done");
  });

  it("в день срока — свой статус", () => {
    const task = source({ status: "review", dueDate: today });
    expect(toTaskListItem(task, today).displayStatus).toBe("review");
  });

  it("без срока — свой статус", () => {
    const task = source({ status: "in_progress" });
    expect(toTaskListItem(task, today).displayStatus).toBe("in_progress");
  });

  it("считает RICE, а без полной оценки оставляет пустым", () => {
    const rated = source({ riceReach: 2000, riceImpact: 1, riceConfidence: 100, riceEffort: 0.5 });
    expect(toTaskListItem(rated, today).riceScore).toBe(4000);
    expect(toTaskListItem(source({ riceReach: 2000 }), today).riceScore).toBeNull();
  });
});

describe("демо-данные «Кварты»", () => {
  const names = new Map(DEMO_TEAM.map((m) => [m.id, m.fullName]));
  const items = DEMO_TASKS.map((demo) =>
    toTaskListItem(
      source({
        id: demo.id,
        title: demo.title,
        assigneeName: names.get(demo.assigneeId) ?? null,
        status: demo.status,
        dueDate: shiftIsoDate(today, demo.dueInDays),
        riceReach: demo.rice?.reach ?? null,
        riceImpact: demo.rice?.impact ?? null,
        riceConfidence: demo.rice?.confidence ?? null,
        riceEffort: demo.rice?.effort ?? null,
      }),
      today,
    ),
  );

  it("просрочена ровно одна задача — баг с историей переводов", () => {
    expect(titles(filterTasksByStatus(items, "overdue"))).toEqual(["Баг с историей переводов"]);
  });

  it("по RICE сверху экран оплаты, затем баг", () => {
    expect(titles(sortTasks(items, "rice")).slice(0, 2)).toEqual([
      "Упростить экран оплаты",
      "Баг с историей переводов",
    ]);
  });
});

describe("filterTasksByStatus", () => {
  const items = [
    item({ title: "А", displayStatus: "todo" }),
    item({ title: "Б", displayStatus: "overdue" }),
    item({ title: "В", displayStatus: "done" }),
  ];

  it("«все» отдаёт весь список", () => {
    expect(filterTasksByStatus(items, "all")).toEqual(items);
  });

  it("«Просрочено» отдаёт только просроченные", () => {
    expect(titles(filterTasksByStatus(items, "overdue"))).toEqual(["Б"]);
  });

  it("просроченная задача со статусом todo в базе не попадает в «К выполнению»", () => {
    const overdueTodo = toTaskListItem(source({ title: "Б", dueDate: yesterday }), today);
    const freshTodo = toTaskListItem(source({ title: "А" }), today);
    expect(titles(filterTasksByStatus([overdueTodo, freshTodo], "todo"))).toEqual(["А"]);
  });

  it("если подходящих нет — пустой список", () => {
    expect(filterTasksByStatus(items, "review")).toEqual([]);
  });
});

describe("filterTasksByAssignee", () => {
  const items = [
    item({ title: "Алины", assigneeId: "alina" }),
    item({ title: "Олега", assigneeId: "oleg" }),
    item({ title: "Ничья", assigneeId: null }),
    item({ title: "Снова Алины", assigneeId: "alina" }),
  ];

  it("без фильтра — задачи всех", () => {
    expect(filterTasksByAssignee(items, null)).toEqual(items);
  });

  it("оставляет задачи одного исполнителя", () => {
    expect(titles(filterTasksByAssignee(items, "alina"))).toEqual(["Алины", "Снова Алины"]);
  });

  it("у человека нет задач — пустой список", () => {
    expect(filterTasksByAssignee(items, "nobody")).toEqual([]);
  });

  it("складывается с фильтром по статусу", () => {
    const mixed = [
      item({ title: "Готово", assigneeId: "alina", displayStatus: "done" }),
      item({ title: "В работе", assigneeId: "alina", displayStatus: "in_progress" }),
      item({ title: "Чужая", assigneeId: "oleg", displayStatus: "done" }),
    ];
    expect(titles(filterTasksByStatus(filterTasksByAssignee(mixed, "alina"), "done"))).toEqual([
      "Готово",
    ]);
  });
});

describe("sortTasks", () => {
  it("по RICE: по убыванию, без оценки — в конце", () => {
    const items = [
      item({ title: "Без оценки", riceScore: null }),
      item({ title: "Мало", riceScore: 10 }),
      item({ title: "Много", riceScore: 500 }),
    ];
    expect(titles(sortTasks(items, "rice"))).toEqual(["Много", "Мало", "Без оценки"]);
  });

  it("по сроку: ближние сверху, без срока — в конце", () => {
    const items = [
      item({ title: "Без срока", dueDate: null }),
      item({ title: "Позже", dueDate: "2026-12-20" }),
      item({ title: "Раньше", dueDate: "2026-12-01" }),
    ];
    expect(titles(sortTasks(items, "due"))).toEqual(["Раньше", "Позже", "Без срока"]);
  });

  it("при равенстве — по названию", () => {
    const items = [
      item({ title: "Яблоко", riceScore: 5 }),
      item({ title: "Арбуз", riceScore: 5 }),
      item({ title: "Ёж", riceScore: null }),
      item({ title: "Банан", riceScore: null }),
    ];
    expect(titles(sortTasks(items, "rice"))).toEqual(["Арбуз", "Яблоко", "Банан", "Ёж"]);
  });

  it("не меняет исходный массив", () => {
    const items = [item({ title: "Б", riceScore: 1 }), item({ title: "А", riceScore: 2 })];
    const copy = [...items];
    sortTasks(items, "rice");
    expect(items).toEqual(copy);
  });
});
