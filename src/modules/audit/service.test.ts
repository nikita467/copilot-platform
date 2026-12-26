import { describe, expect, it } from "vitest";

import { listRecentAuditEvents, recordAuditEvent } from "@/modules/audit/service";
import type { AuditEventInput } from "@/modules/audit/types";

// Здесь проверяется только вход: все случаи отклоняются до обращения к базе,
// поэтому тесту база не нужна. Запись и чтение — в audit.db.test.ts.

const base: AuditEventInput = {
  actorType: "human",
  actorMemberId: "a0000000-0000-4000-8000-000000000003",
  action: "updated",
  entityType: "task",
  entityId: "b0000000-0000-4000-8000-000000000004",
  before: { status: "todo" },
  after: { status: "in_progress" },
};

describe("recordAuditEvent: проверка входа", () => {
  it("не записывает «изменено», если ничего не изменилось", async () => {
    await expect(
      recordAuditEvent({ ...base, before: { status: "done" }, after: { status: "done" } }),
    ).rejects.toThrow(/без изменений/);
  });

  it("требует, чтобы «до» и «после» подходили к действию", async () => {
    await expect(recordAuditEvent({ ...base, action: "created" })).rejects.toThrow(/создано/);
    await expect(recordAuditEvent({ ...base, action: "deleted" })).rejects.toThrow(/удалено/);
    await expect(recordAuditEvent({ ...base, before: null })).rejects.toThrow(/изменено/);
  });
});

describe("listRecentAuditEvents: проверка входа", () => {
  it.each([0, -1, 101, 2.5])("отклоняет limit = %s", async (limit) => {
    await expect(listRecentAuditEvents(limit)).rejects.toThrow(/от 1 до 100/);
  });
});
