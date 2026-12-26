import { describe, expect, it } from "vitest";

import type { OutcomeWithTarget } from "@/modules/rooms/outcome-repository";
import { groupOutcomes } from "@/modules/rooms/outcomes";

const at = new Date("2026-12-19T10:00:00.000Z");

const row = (
  patch: Partial<OutcomeWithTarget["outcome"]>,
  extra: Partial<OutcomeWithTarget> = {},
) =>
  ({
    outcome: {
      id: "o",
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
      roomId: "room",
      agendaItemId: null,
      retroCardId: null,
      kind: "task",
      taskId: null,
      knowledgeEntryId: null,
      createdById: "me",
      ...patch,
    },
    taskTitle: null,
    taskDeletedAt: null,
    entryTitle: null,
    entryDeletedAt: null,
    ...extra,
  }) satisfies OutcomeWithTarget;

describe("groupOutcomes", () => {
  const outcomesOf = groupOutcomes([
    row({ agendaItemId: "item", kind: "task", taskId: "task-1" }, { taskTitle: "Онбординг" }),
    row(
      { agendaItemId: "item", kind: "knowledge_entry", knowledgeEntryId: "entry-1" },
      { entryTitle: "Решение: онбординг" },
    ),
    row(
      { retroCardId: "card", kind: "task", taskId: "task-2" },
      { taskTitle: "Стабильные тесты", taskDeletedAt: at },
    ),
  ]);

  it("итоги решения — по своему источнику", () => {
    expect(outcomesOf("agenda_item", "item")).toEqual([
      { kind: "task", targetId: "task-1", title: "Онбординг", deleted: false },
      { kind: "knowledge_entry", targetId: "entry-1", title: "Решение: онбординг", deleted: false },
    ]);
  });

  it("удалённая задача помечена, а не пропадает", () => {
    expect(outcomesOf("retro_card", "card")).toEqual([
      { kind: "task", targetId: "task-2", title: "Стабильные тесты", deleted: true },
    ]);
  });

  it("у источника без итогов — пусто; одинаковый id другого вида не путается", () => {
    expect(outcomesOf("retro_card", "item")).toEqual([]);
    expect(outcomesOf("agenda_item", "other")).toEqual([]);
  });
});
