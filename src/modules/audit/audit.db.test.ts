import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { insertAuditEvent } from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import {
  listAuditEventsSince,
  listRecentAuditEvents,
  recordAuditEvent,
} from "@/modules/audit/service";
import { teamMembers } from "@/modules/team/schema";

// Работает с настоящей базой: pnpm test:db. Всё, что создаёт, удаляет за собой.

loadLocalEnv();

const memberId = randomUUID();
const taskId = randomUUID();

describe("журнал изменений с настоящей базой", () => {
  beforeAll(async () => {
    await getDb().insert(teamMembers).values({
      id: memberId,
      fullName: "Тестовый автор",
      role: "developer",
      weeklyCapacityHours: 30,
    });
  });

  afterAll(async () => {
    const db = getDb();
    // Журнал в приложении не удаляется; тест убирает только свои записи.
    await db.delete(auditLog).where(eq(auditLog.actorMemberId, memberId));
    await db.delete(teamMembers).where(eq(teamMembers.id, memberId));
    await closeDb();
  });

  it("записывает события человека и ассистента и читает их новыми сверху", async () => {
    const human = await recordAuditEvent({
      actorType: "human",
      actorMemberId: memberId,
      action: "updated",
      entityType: "task",
      entityId: taskId,
      before: { title: "Тестовая задача", status: "todo" },
      after: { title: "Тестовая задача", status: "in_progress" },
    });
    const assistant = await recordAuditEvent({
      actorType: "assistant",
      actorMemberId: memberId,
      action: "created",
      entityType: "task",
      entityId: randomUUID(),
      before: null,
      after: { title: "Задача от ассистента" },
    });

    // Сохранились только изменившиеся поля.
    expect(human.before).toEqual({ status: "todo" });
    expect(human.after).toEqual({ status: "in_progress" });
    expect(assistant.before).toBeNull();

    const [latest, previous] = await listRecentAuditEvents(2);
    expect(latest).toMatchObject({
      id: assistant.id,
      actorType: "assistant",
      actorName: "Тестовый автор",
      action: "created",
      after: { title: "Задача от ассистента" },
    });
    expect(previous).toMatchObject({ id: human.id, actorType: "human", entityId: taskId });

    const [onlyOne, ...rest] = await listRecentAuditEvents(1);
    expect(onlyOne.id).toBe(assistant.id);
    expect(rest).toHaveLength(0);
  });

  it("события за период: с границей включительно, только нужного типа, новые сверху", async () => {
    const add = async (createdAt: string, entityType: "task" | "team_member") => {
      const row = await insertAuditEvent(getDb(), {
        actorType: "human",
        actorMemberId: memberId,
        action: "created",
        entityType,
        entityId: randomUUID(),
        after: { title: "Период" },
        createdAt: new Date(createdAt),
      });
      return row.id;
    };
    await add("2099-01-01T09:59:59Z", "task");
    const onBorder = await add("2099-01-01T10:00:00Z", "task");
    await add("2099-01-01T11:00:00Z", "team_member");
    const latest = await add("2099-01-02T10:00:00Z", "task");

    const events = await listAuditEventsSince("task", new Date("2099-01-01T10:00:00Z"));
    expect(events.map((event) => event.id)).toEqual([latest, onBorder]);
    expect(events[0].actorName).toBe("Тестовый автор");
  });

  it("база сама не даёт записать «создано» с заполненным «до»", async () => {
    // Через репозиторий напрямую, в обход проверки сервиса.
    await expect(
      insertAuditEvent(getDb(), {
        actorType: "human",
        actorMemberId: memberId,
        action: "created",
        entityType: "task",
        entityId: randomUUID(),
        before: { status: "todo" },
        after: { status: "todo" },
      }),
    ).rejects.toThrow();
  });

  it("событие из откатившейся транзакции не остаётся в журнале", async () => {
    const entityId = randomUUID();
    await expect(
      getDb().transaction(async (tx) => {
        await recordAuditEvent(
          {
            actorType: "human",
            actorMemberId: memberId,
            action: "deleted",
            entityType: "task",
            entityId,
            before: { title: "Удаляемая" },
            after: null,
          },
          tx,
        );
        throw new Error("изменение не удалось");
      }),
    ).rejects.toThrow("изменение не удалось");

    const rows = await getDb().select().from(auditLog).where(eq(auditLog.entityId, entityId));
    expect(rows).toHaveLength(0);
  });
});
