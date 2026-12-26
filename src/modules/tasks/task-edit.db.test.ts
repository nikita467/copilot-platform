import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import type { Actor } from "@/modules/auth/permissions";
import { loadLocalEnv } from "@/lib/db/load-env";
import { auditLog } from "@/modules/audit/schema";
import type { CreateTaskInput } from "@/modules/tasks/create-task-schema";
import { tasks } from "@/modules/tasks/schema";
import { changeTaskStatus, createTask, getTaskCard, updateTask } from "@/modules/tasks/service";
import { teamMembers } from "@/modules/team/schema";

// Работает с настоящей базой: pnpm test:db. Всё, что создаёт, удаляет за собой.

loadLocalEnv();

const actorId = randomUUID();
const actor: Actor = { memberId: actorId, role: "member" };
const today = "2026-12-06";

const input: CreateTaskInput = {
  title: "Правка: исходная",
  assigneeId: actorId,
  estimateHours: 8,
  dueDate: "2027-01-15",
  status: "todo",
  riceReach: null,
  riceImpact: null,
  riceConfidence: null,
  riceEffort: null,
};

async function create(title: string) {
  const result = await createTask({ ...input, title }, actor);
  if (!result.success) throw new Error("не удалось создать задачу для теста");
  return result.task;
}

async function eventsOf(taskId: string) {
  return getDb().select().from(auditLog).where(eq(auditLog.entityId, taskId));
}

describe("изменение задачи с настоящей базой", () => {
  beforeAll(async () => {
    await getDb().insert(teamMembers).values({
      id: actorId,
      fullName: "Тестовый редактор",
      role: "developer",
      weeklyCapacityHours: 30,
    });
  });

  afterAll(async () => {
    const db = getDb();
    // Журнал в приложении не удаляется; тест убирает только свои записи.
    await db.delete(auditLog).where(eq(auditLog.actorMemberId, actorId));
    await db.delete(tasks).where(eq(tasks.assigneeId, actorId));
    await db.delete(teamMembers).where(eq(teamMembers.id, actorId));
    await closeDb();
  });

  it("сохраняет изменения, а в истории карточки видно «было → стало»", async () => {
    const task = await create("Правка: оценка и срок");

    const result = await updateTask(
      task.id,
      { ...input, title: task.title, estimateHours: 12.5, dueDate: null },
      actor,
    );

    expect(result).toEqual({ success: true });
    const card = await getTaskCard(task.id, today);
    expect(card).toMatchObject({ estimateHours: 12.5, dueDate: null });
    expect(card?.history[0]).toMatchObject({ action: "updated", isAssistant: false });
    expect(card?.history[0].changes.map((c) => c.field)).toEqual(["estimateHours", "dueDate"]);
  });

  it("сохранение без изменений — ошибка, событий не прибавляется", async () => {
    const task = await create("Правка: без изменений");
    const before = await eventsOf(task.id);

    const result = await updateTask(task.id, { ...input, title: task.title }, actor);

    expect(result).toEqual({ success: false, formError: "Нет изменений, сохранять нечего" });
    expect(await eventsOf(task.id)).toHaveLength(before.length);
  });

  it("смена статуса — одно событие только со статусом", async () => {
    const task = await create("Правка: статус");

    await changeTaskStatus(task.id, "review", actor);

    const updates = (await eventsOf(task.id)).filter((event) => event.action === "updated");
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ before: { status: "todo" }, after: { status: "review" } });
  });

  it("если журнал не записался, задача не меняется", async () => {
    const task = await create("Правка: без журнала");

    // Автора нет в команде: запись в журнал упадёт на внешнем ключе, транзакция откатится.
    await expect(
      changeTaskStatus(task.id, "done", { memberId: randomUUID(), role: "member" }),
    ).rejects.toThrow();

    const [saved] = await getDb().select().from(tasks).where(eq(tasks.id, task.id));
    expect(saved?.status).toBe("todo");
  });

  it("удалённую задачу изменить нельзя", async () => {
    const task = await create("Правка: удалённая");
    await getDb().update(tasks).set({ deletedAt: new Date() }).where(eq(tasks.id, task.id));

    expect(await changeTaskStatus(task.id, "done", actor)).toEqual({
      success: false,
      notFound: true,
    });
  });
});
