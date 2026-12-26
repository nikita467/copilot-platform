import { describe, expect, it, vi } from "vitest";

import { groupTasksByStatus } from "@/modules/tasks/task-board";
import {
  moveTaskOnBoard,
  planTaskMove,
  runTaskMove,
  type TaskMoveSaveResult,
} from "@/modules/tasks/task-board-move";
import { toTaskListItem, type TaskListSource } from "@/modules/tasks/task-list";
import type { TaskBoardColumn } from "@/modules/tasks/types";

const today = "2026-12-04";
const yesterday = "2026-12-03";
const context = { sort: "due" as const, today };

function task(overrides: Partial<TaskListSource> & { title: string }) {
  const source: TaskListSource = {
    id: overrides.title,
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

function board(): TaskBoardColumn[] {
  return groupTasksByStatus([
    task({ title: "Онбординг", status: "todo", dueDate: "2026-12-20" }),
    task({ title: "Оплата", status: "in_progress", dueDate: "2026-12-10" }),
    task({ title: "Баг", status: "in_progress", dueDate: yesterday }),
    task({ title: "Опрос", status: "review", dueDate: "2026-12-15" }),
  ]);
}

const titlesByColumn = (columns: TaskBoardColumn[]) =>
  Object.fromEntries(columns.map((c) => [c.status, c.items.map((i) => i.title)]));

const ok: TaskMoveSaveResult = { message: "Статус изменён", isError: false };

describe("planTaskMove", () => {
  it("перенос в другую колонку: что, откуда и куда", () => {
    const move = planTaskMove(board(), "Оплата", "review");
    expect(move && [move.task.title, move.from, move.to]).toEqual([
      "Оплата",
      "in_progress",
      "review",
    ]);
  });

  it("в ту же колонку — переносить нечего", () => {
    expect(planTaskMove(board(), "Оплата", "in_progress")).toBeNull();
  });

  it("неизвестная задача или не колонка доски — переносить нечего", () => {
    expect(planTaskMove(board(), "Нет такой", "done")).toBeNull();
    expect(planTaskMove(board(), "Оплата", "overdue")).toBeNull();
    expect(planTaskMove(board(), "Оплата", null)).toBeNull();
  });
});

describe("moveTaskOnBoard", () => {
  it("карточка уходит из старой колонки и встаёт в новую по сроку", () => {
    const columns = moveTaskOnBoard(board(), "Оплата", "review", context);
    expect(titlesByColumn(columns)).toEqual({
      todo: ["Онбординг"],
      in_progress: ["Баг"],
      review: ["Оплата", "Опрос"],
      done: [],
    });
    expect(columns[2].items[0].status).toBe("review");
  });

  it("исходные колонки не меняются", () => {
    const before = board();
    const snapshot = structuredClone(before);
    moveTaskOnBoard(before, "Оплата", "done", context);
    expect(before).toEqual(snapshot);
  });

  it("просроченная переносится как обычная и остаётся «Просрочено», пока не готова", () => {
    const columns = moveTaskOnBoard(board(), "Баг", "review", context);
    const moved = columns[2].items.find((i) => i.title === "Баг");
    expect(moved?.displayStatus).toBe("overdue");
  });

  it("в «Готово» метка «Просрочено» пропадает", () => {
    const columns = moveTaskOnBoard(board(), "Баг", "done", context);
    expect(columns[3].items.map((i) => [i.title, i.displayStatus])).toEqual([["Баг", "done"]]);
  });

  it("неизвестная задача — доска как была", () => {
    const before = board();
    expect(moveTaskOnBoard(before, "Нет такой", "done", context)).toBe(before);
  });
});

describe("runTaskMove", () => {
  it("успех: сохраняет один раз и показывает доску после переноса", async () => {
    const save = vi.fn().mockResolvedValue(ok);
    const outcome = await runTaskMove({
      columns: board(),
      taskId: "Оплата",
      toStatus: "done",
      save,
      ...context,
    });

    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith("Оплата", "done");
    expect(outcome?.isError).toBe(false);
    expect(outcome?.message).toBe("Задача «Оплата» перенесена в «Готово»");
    expect(titlesByColumn(outcome!.columns).done).toEqual(["Оплата"]);
  });

  it("сервер отказал: карточка возвращается на место, видна причина", async () => {
    const before = board();
    const save = vi.fn().mockResolvedValue({ message: "Задача не найдена", isError: true });
    const outcome = await runTaskMove({
      columns: before,
      taskId: "Оплата",
      toStatus: "done",
      save,
      ...context,
    });

    expect(outcome).toEqual({ columns: before, message: "Задача не найдена", isError: true });
    expect(titlesByColumn(outcome!.columns).in_progress).toContain("Оплата");
  });

  it("запрос упал (нет сети): карточка возвращается, понятная ошибка", async () => {
    const before = board();
    const save = vi.fn().mockRejectedValue(new Error("Failed to fetch"));
    const outcome = await runTaskMove({
      columns: before,
      taskId: "Баг",
      toStatus: "done",
      save,
      ...context,
    });

    expect(outcome?.columns).toBe(before);
    expect(outcome?.isError).toBe(true);
    expect(outcome?.message).toMatch(/Не удалось перенести задачу/);
  });

  it("ошибка без текста — всё равно понятная ошибка", async () => {
    const save = vi.fn().mockResolvedValue({ message: null, isError: true });
    const outcome = await runTaskMove({
      columns: board(),
      taskId: "Оплата",
      toStatus: "done",
      save,
      ...context,
    });
    expect(outcome?.message).toMatch(/Не удалось перенести задачу/);
  });

  it("в ту же колонку — ничего не сохраняет", async () => {
    const save = vi.fn().mockResolvedValue(ok);
    const outcome = await runTaskMove({
      columns: board(),
      taskId: "Оплата",
      toStatus: "in_progress",
      save,
      ...context,
    });
    expect(outcome).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });
});
