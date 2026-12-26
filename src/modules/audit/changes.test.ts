import { describe, expect, it } from "vitest";

import { diffChanges } from "@/modules/audit/changes";

describe("diffChanges", () => {
  it("оставляет только изменившиеся поля", () => {
    expect(
      diffChanges(
        { title: "Push-уведомления", status: "todo", estimateHours: 14 },
        { title: "Push-уведомления", status: "in_progress", estimateHours: 14 },
      ),
    ).toEqual({ before: { status: "todo" }, after: { status: "in_progress" } });
  });

  it("замечает появившееся и исчезнувшее поле", () => {
    expect(diffChanges({ dueDate: "2026-12-01" }, { assigneeId: "a1" })).toEqual({
      before: { dueDate: "2026-12-01", assigneeId: null },
      after: { dueDate: null, assigneeId: "a1" },
    });
  });

  it("без изменений возвращает пустые объекты", () => {
    expect(diffChanges({ status: "done" }, { status: "done" })).toEqual({ before: {}, after: {} });
  });

  it("при создании и удалении возвращает сторону целиком", () => {
    expect(diffChanges(null, { title: "Новая" })).toEqual({
      before: null,
      after: { title: "Новая" },
    });
    expect(diffChanges({ title: "Старая" }, null)).toEqual({
      before: { title: "Старая" },
      after: null,
    });
  });
});
