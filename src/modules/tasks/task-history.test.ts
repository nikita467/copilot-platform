import { describe, expect, it } from "vitest";

import type { AuditEvent } from "@/modules/audit/types";
import { describeTaskEvent, formatHistoryValue } from "@/modules/tasks/task-history";

// Intl ставит неразрывные пробелы; для сравнения приводим их к обычным.
const plain = (text: string) => text.replace(/[  ]/g, " ");

const alinaId = "a0000000-0000-4000-8000-000000000002";
const artemId = "a0000000-0000-4000-8000-000000000003";
const names = new Map([
  [alinaId, "Алина"],
  [artemId, "Артём"],
]);

function event(overrides: Partial<AuditEvent> = {}): AuditEvent {
  return {
    id: "c0000000-0000-4000-8000-000000000001",
    createdAt: new Date("2026-12-05T11:30:00Z"),
    actorType: "human",
    actorMemberId: artemId,
    agentId: null,
    actorName: "Артём",
    action: "updated",
    entityType: "task",
    entityId: "b0000000-0000-4000-8000-000000000004",
    before: { status: "todo" },
    after: { status: "in_progress" },
    ...overrides,
  };
}

describe("describeTaskEvent", () => {
  it("изменение статуса человеком — подписи вместо кодов", () => {
    expect(describeTaskEvent(event(), names)).toEqual({
      id: "c0000000-0000-4000-8000-000000000001",
      actorName: "Артём",
      isAssistant: false,
      action: "updated",
      createdAt: "2026-12-05T11:30:00.000Z",
      changes: [{ field: "status", label: "Статус", before: "К выполнению", after: "В работе" }],
    });
  });

  it("действие ассистента помечено, автор — подтвердивший человек", () => {
    const item = describeTaskEvent(event({ actorType: "assistant", actorName: "Мария" }), names);
    expect(item).toMatchObject({ isAssistant: true, actorName: "Мария" });
  });

  it("«создано» — без списка изменений", () => {
    const created = event({ action: "created", before: null, after: { title: "Новая" } });
    expect(describeTaskEvent(created, names).changes).toEqual([]);
  });

  it("исполнитель по имени, снятие исполнителя и удалённый участник", () => {
    const changes = (before: unknown, after: unknown) =>
      describeTaskEvent(
        event({ before: { assigneeId: before }, after: { assigneeId: after } }),
        names,
      ).changes[0];

    expect(changes(alinaId, artemId)).toMatchObject({ before: "Алина", after: "Артём" });
    expect(changes(alinaId, null)).toMatchObject({ before: "Алина", after: "Не назначен" });
    expect(changes("a0000000-0000-4000-8000-000000000099", alinaId)).toMatchObject({
      before: "Участник удалён",
    });
  });

  it("несколько полей — в порядке карточки, незнакомое поле в конце и как есть", () => {
    const item = describeTaskEvent(
      event({
        before: { legacy: "x", dueDate: null, estimateHours: 8, title: "Старое" },
        after: { legacy: "y", dueDate: "2026-12-20", estimateHours: 12.5, title: "Новое" },
      }),
      names,
    );
    expect(item.changes.map((c) => [c.label, c.before, plain(c.after)])).toEqual([
      ["Название", "Старое", "Новое"],
      ["Оценка", "8 ч", "12,5 ч"],
      ["Срок", "—", "20 дек."],
      ["legacy", "x", "y"],
    ]);
  });
});

describe("formatHistoryValue: RICE", () => {
  it("каждое поле в своих единицах", () => {
    expect(plain(formatHistoryValue("riceReach", 2000, names))).toBe("2 000");
    expect(formatHistoryValue("riceImpact", 0.5, names)).toBe("0,5");
    expect(plain(formatHistoryValue("riceConfidence", 80, names))).toBe("80 %");
    expect(plain(formatHistoryValue("riceEffort", 1.5, names))).toBe("1,5 нед.");
    expect(formatHistoryValue("riceEffort", null, names)).toBe("—");
  });

  it("неожиданный тип значения не роняет страницу", () => {
    expect(formatHistoryValue("status", "archived", names)).toBe("archived");
    expect(formatHistoryValue("estimateHours", "много", names)).toBe("—");
    expect(formatHistoryValue("note", { a: 1 }, names)).toBe('{"a":1}');
  });
});
