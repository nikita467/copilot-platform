import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import type { Actor } from "@/modules/auth/permissions";
import { loadLocalEnv } from "@/lib/db/load-env";
import { auditLog } from "@/modules/audit/schema";
import { recordAuditEvent } from "@/modules/audit/service";
import { tasks } from "@/modules/tasks/schema";
import { createTask, getTaskCard } from "@/modules/tasks/service";
import { teamMembers } from "@/modules/team/schema";

// Работает с настоящей базой: pnpm test:db. Всё, что создаёт, удаляет за собой.

loadLocalEnv();

const actorId = randomUUID();
const actor: Actor = { memberId: actorId, role: "member" };
const today = "2026-12-05";
const base = {
  assigneeId: actorId,
  estimateHours: null,
  dueDate: null,
  status: "todo" as const,
  riceReach: null,
  riceImpact: null,
  riceConfidence: null,
  riceEffort: null,
};

async function create(title: string) {
  const result = await createTask({ ...base, title }, actor);
  if (!result.success) throw new Error("не удалось создать задачу для теста");
  return result.task;
}

describe("карточка задачи с настоящей базой", () => {
  beforeAll(async () => {
    await getDb().insert(teamMembers).values({
      id: actorId,
      fullName: "Тестовый автор",
      role: "analyst",
      weeklyCapacityHours: 30,
    });
  });

  afterAll(async () => {
    const db = getDb();
    // Журнал в приложении не удаляется; тест убирает только свои записи.
    await db.delete(auditLog).where(eq(auditLog.actorMemberId, actorId));
    await db.delete(tasks).where(inArray(tasks.assigneeId, [actorId]));
    await db.delete(teamMembers).where(eq(teamMembers.id, actorId));
    await closeDb();
  });

  it("история — только события этой задачи, новые сверху", async () => {
    const task = await create("Карточка: своя задача");
    const other = await create("Карточка: чужая задача");
    await recordAuditEvent({
      actorType: "assistant",
      actorMemberId: actorId,
      action: "updated",
      entityType: "task",
      entityId: task.id,
      before: { status: "todo" },
      after: { status: "review" },
    });

    const card = await getTaskCard(task.id, today);

    expect(card?.title).toBe("Карточка: своя задача");
    expect(card?.assigneeName).toBe("Тестовый автор");
    expect(card?.history.map((item) => [item.action, item.isAssistant])).toEqual([
      ["updated", true],
      ["created", false],
    ]);
    expect(card?.history[0].changes).toEqual([
      { field: "status", label: "Статус", before: "К выполнению", after: "На ревью" },
    ]);
    expect(card?.history.some((item) => item.id === other.id)).toBe(false);
  });

  it("удалённой и несуществующей задачи нет", async () => {
    const task = await create("Карточка: удалённая");
    await getDb().update(tasks).set({ deletedAt: new Date() }).where(eq(tasks.id, task.id));

    expect(await getTaskCard(task.id, today)).toBeNull();
    expect(await getTaskCard(randomUUID(), today)).toBeNull();
  });
});
