import { describe, expect, it } from "vitest";

import { taskStatus } from "@/modules/tasks/schema";
import {
  DISPLAY_STATUSES,
  getDisplayStatus,
  getTaskStatusLabel,
  TASK_STATUSES,
} from "@/modules/tasks/task-status";

describe("статусы задач", () => {
  it("в базе ровно те статусы, что в списке, и нет «Просрочено»", () => {
    expect(taskStatus.enumValues).toEqual([...TASK_STATUSES]);
    expect(taskStatus.enumValues).not.toContain("overdue");
  });

  it("сопоставляет каждому статусу экрана точную подпись", () => {
    expect(DISPLAY_STATUSES.map((status) => [status, getTaskStatusLabel(status)])).toEqual([
      ["todo", "К выполнению"],
      ["in_progress", "В работе"],
      ["review", "На ревью"],
      ["done", "Готово"],
      ["overdue", "Просрочено"],
    ]);
  });

  it("не повторяет подписи у разных статусов", () => {
    const labels = DISPLAY_STATUSES.map(getTaskStatusLabel);
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe("getDisplayStatus", () => {
  const today = "2026-12-03";

  it("показывает «Просрочено», если срок прошёл, а задача не готова", () => {
    expect(getDisplayStatus({ status: "in_progress", dueDate: "2026-12-02" }, today)).toBe(
      "overdue",
    );
    expect(getDisplayStatus({ status: "todo", dueDate: "2025-01-01" }, today)).toBe("overdue");
  });

  it("готовая задача не бывает просроченной", () => {
    expect(getDisplayStatus({ status: "done", dueDate: "2026-12-02" }, today)).toBe("done");
  });

  it("в день срока и раньше показывает свой статус", () => {
    expect(getDisplayStatus({ status: "review", dueDate: today }, today)).toBe("review");
    expect(getDisplayStatus({ status: "todo", dueDate: "2026-12-10" }, today)).toBe("todo");
  });

  it("без срока показывает свой статус", () => {
    expect(getDisplayStatus({ status: "in_progress", dueDate: null }, today)).toBe("in_progress");
  });
});
