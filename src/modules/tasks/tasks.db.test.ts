import { randomUUID } from "node:crypto";

import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import type { Actor } from "@/modules/auth/permissions";
import { loadLocalEnv } from "@/lib/db/load-env";
import { auditLog } from "@/modules/audit/schema";
import type { CreateTaskInput } from "@/modules/tasks/create-task-schema";
import { tasks } from "@/modules/tasks/schema";
import { createTask } from "@/modules/tasks/service";
import { teamMembers } from "@/modules/team/schema";

// Работает с настоящей базой: pnpm test:db. Всё, что создаёт, удаляет за собой.

loadLocalEnv();

const actorId = randomUUID();
const actor: Actor = { memberId: actorId, role: "member" };
const assigneeId = randomUUID();
const deletedMemberId = randomUUID();
const marker = `Тест создания ${randomUUID()}`;

const input: CreateTaskInput = {
  title: `${marker}: экран оплаты`,
  assigneeId,
  estimateHours: 12.5,
  dueDate: "2027-01-15",
  status: "todo",
  riceReach: 2000,
  riceImpact: 2,
  riceConfidence: 80,
  riceEffort: 0.5,
};

async function findTasksByTitle(title: string) {
  return getDb().select().from(tasks).where(eq(tasks.title, title));
}

describe("создание задачи с настоящей базой", () => {
  beforeAll(async () => {
    const member = { role: "developer" as const, weeklyCapacityHours: 30 };
    await getDb()
      .insert(teamMembers)
      .values([
        { id: actorId, fullName: "Тестовый автор", ...member },
        { id: assigneeId, fullName: "Тестовый исполнитель", ...member },
        { id: deletedMemberId, fullName: "Удалённый", ...member, deletedAt: new Date() },
      ]);
  });

  afterAll(async () => {
    const db = getDb();
    const memberIds = [actorId, assigneeId, deletedMemberId];
    // Журнал в приложении не удаляется; тест убирает только свои записи.
    await db.delete(auditLog).where(inArray(auditLog.actorMemberId, memberIds));
    await db.delete(tasks).where(inArray(tasks.assigneeId, memberIds));
    await db.delete(teamMembers).where(inArray(teamMembers.id, memberIds));
    await closeDb();
  });

  it("сохраняет задачу и событие «создано» от человека", async () => {
    const result = await createTask(input, actor);
    if (!result.success) throw new Error("ожидали успех");

    const [saved] = await findTasksByTitle(input.title);
    expect(saved).toMatchObject({ ...input, id: result.task.id });

    const events = await getDb()
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityType, "task"), eq(auditLog.entityId, result.task.id)));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actorType: "human",
      actorMemberId: actorId,
      action: "created",
      before: null,
      after: { title: input.title, assigneeId, riceEffort: 0.5, status: "todo" },
    });
  });

  it("если журнал не записался, задачи тоже нет", async () => {
    const title = `${marker}: без журнала`;
    // Автора нет в команде: запись в журнал упадёт на внешнем ключе.
    await expect(
      createTask({ ...input, title }, { memberId: randomUUID(), role: "member" }),
    ).rejects.toThrow();

    expect(await findTasksByTitle(title)).toHaveLength(0);
  });

  it("удалённого участника нельзя назначить исполнителем", async () => {
    const title = `${marker}: удалённый исполнитель`;
    const result = await createTask({ ...input, title, assigneeId: deletedMemberId }, actor);

    expect(result.success).toBe(false);
    expect(await findTasksByTitle(title)).toHaveLength(0);
  });
});
