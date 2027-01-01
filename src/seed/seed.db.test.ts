import { randomUUID } from "node:crypto";

import { asc, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { toLocalIsoDate } from "@/lib/date";
import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { auditLog } from "@/modules/audit/schema";
import { knowledgeEntries, knowledgeLinks } from "@/modules/knowledge/schema";
import { notifications } from "@/modules/notifications/schema";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";
import { DEMO_TASKS, DEMO_TEAM, MEMBER_IDS } from "@/seed/demo-data";
import { KNOWLEDGE_IDS } from "@/seed/demo-knowledge";
import { buildProductMetricRows } from "@/seed/demo-product-metrics";
import { buildEventRows, buildTaskRows } from "@/seed/seed";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

// Настоящее «сейчас», а не фиксированная дата: иначе демо-события могут оказаться в будущем
// и помешать другим тестам, которые читают «последние события».
const NOW = new Date();
const TODAY = toLocalIsoDate(NOW);
const foreignMemberId = randomUUID();
const appTaskId = randomUUID();
const appEventId = randomUUID();
const appEntryId = randomUUID();

loadLocalEnv();

describe("seedDemoData с настоящей базой", () => {
  beforeAll(async () => {
    // «Чужая» запись: seed не должен её трогать.
    await getDb().insert(teamMembers).values({
      id: foreignMemberId,
      fullName: "Тестовый участник",
      role: "qa",
      weeklyCapacityHours: 10,
    });
  });

  afterAll(async () => {
    const db = getDb();
    // Журнал в приложении не удаляется; тест убирает только свои записи.
    await db.delete(auditLog).where(eq(auditLog.id, appEventId));
    await db.delete(knowledgeLinks).where(eq(knowledgeLinks.sourceEntryId, appEntryId));
    await db.delete(knowledgeEntries).where(eq(knowledgeEntries.id, appEntryId));
    await db.delete(tasks).where(eq(tasks.id, appTaskId));
    await db.delete(teamMembers).where(eq(teamMembers.id, foreignMemberId));
    await closeDb();
  });

  it("повторный запуск работает, когда на демо-участников ссылаются записи из приложения", async () => {
    const db = getDb();
    await seedDemoDataForTests(db, NOW);
    // Как будто Никита создал задачу через форму и назначил её Алине.
    await db.insert(tasks).values({
      id: appTaskId,
      title: "Задача из приложения",
      assigneeId: MEMBER_IDS.alina,
    });
    await db.insert(auditLog).values({
      id: appEventId,
      actorType: "human",
      actorMemberId: MEMBER_IDS.nikita,
      action: "created",
      entityType: "task",
      entityId: appTaskId,
      after: { title: "Задача из приложения" },
    });

    // И пришло уведомление о демо-задаче: оно не должно мешать заменить задачу.
    await db.insert(notifications).values({
      recipientId: MEMBER_IDS.alina,
      type: "task_changed",
      title: "Уведомление из приложения",
      body: "",
      taskId: DEMO_TASKS[0].id,
    });

    await expect(seedDemoDataForTests(db, NOW)).resolves.toEqual({
      users: 5,
      members: 5,
      tasks: 23,
      events: 52,
      notifications: 3,
      proposals: 1,
      agents: 3,
      metricDays: buildProductMetricRows(NOW).days.length,
      aiServices: 5,
      knowledgeEntries: 11,
      knowledgeLinks: 21,
      rooms: 2,
      sprints: 2,
    });

    const [appTask] = await db.select().from(tasks).where(eq(tasks.id, appTaskId));
    expect(appTask?.assigneeId).toBe(MEMBER_IDS.alina);
    const [appEvent] = await db.select().from(auditLog).where(eq(auditLog.id, appEventId));
    expect(appEvent?.actorMemberId).toBe(MEMBER_IDS.nikita);
  });

  it("возвращает демо-участнику демо-значения и снимает пометку «удалён»", async () => {
    const db = getDb();
    await db
      .update(teamMembers)
      .set({ fullName: "Переименован", deletedAt: new Date() })
      .where(eq(teamMembers.id, MEMBER_IDS.denis));

    await seedDemoDataForTests(db, NOW);

    const [denis] = await db.select().from(teamMembers).where(eq(teamMembers.id, MEMBER_IDS.denis));
    expect(denis).toMatchObject({ fullName: "Денис", deletedAt: null });
  });

  it("повторный запуск снова делает демо-уведомления непрочитанными, без дублей", async () => {
    const db = getDb();
    await seedDemoDataForTests(db, NOW);
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.recipientId, MEMBER_IDS.nikita));

    await seedDemoDataForTests(db, NOW);

    const rows = await db
      .select({ isRead: notifications.isRead })
      .from(notifications)
      .where(eq(notifications.recipientId, MEMBER_IDS.nikita));
    expect(rows).toEqual([{ isRead: false }, { isRead: false }, { isRead: false }]);
  });

  it("база знаний: повторный запуск не мешает записям из приложения и не создаёт дублей", async () => {
    const db = getDb();
    await seedDemoDataForTests(db, NOW);
    await db.insert(knowledgeEntries).values({
      id: appEntryId,
      title: "Запись из приложения",
      type: "decision",
      body: "Текст",
      authorId: MEMBER_IDS.alina,
    });
    // Связи с демо-задачей и демо-записью не должны помешать их заменить.
    await db.insert(knowledgeLinks).values([
      { sourceEntryId: appEntryId, type: "affects", targetTaskId: DEMO_TASKS[0].id },
      { sourceEntryId: appEntryId, type: "affects", targetEntryId: KNOWLEDGE_IDS.release },
    ]);

    await seedDemoDataForTests(db, NOW);

    const entries = await db.select({ title: knowledgeEntries.title }).from(knowledgeEntries);
    expect(new Set(entries.map(({ title }) => title)).size).toBe(entries.length);
    expect(entries.map(({ title }) => title)).toContain("Запись из приложения");
  });

  it("при повторном запуске не создаёт дублей и не трогает чужие записи", async () => {
    const db = getDb();
    const expectedCounts = {
      users: 5,
      members: 5,
      tasks: 23,
      events: 52,
      notifications: 3,
      proposals: 1,
      agents: 3,
      metricDays: buildProductMetricRows(NOW).days.length,
      aiServices: 5,
      knowledgeEntries: 11,
      knowledgeLinks: 21,
      rooms: 2,
      sprints: 2,
    };
    expect(await seedDemoDataForTests(db, NOW)).toEqual(expectedCounts);
    expect(await seedDemoDataForTests(db, NOW)).toEqual(expectedCounts);

    const members = await db
      .select({ id: teamMembers.id })
      .from(teamMembers)
      .where(
        inArray(
          teamMembers.fullName,
          DEMO_TEAM.map((m) => m.fullName),
        ),
      );
    expect(members).toHaveLength(DEMO_TEAM.length);

    // Ищем по названиям, а не по id: так заметим дубль, даже если у него другой id.
    const seededTasks = await db
      .select({
        id: tasks.id,
        title: tasks.title,
        assigneeId: tasks.assigneeId,
        estimateHours: tasks.estimateHours,
        status: tasks.status,
        dueDate: tasks.dueDate,
        riceReach: tasks.riceReach,
        riceImpact: tasks.riceImpact,
        riceConfidence: tasks.riceConfidence,
        riceEffort: tasks.riceEffort,
      })
      .from(tasks)
      .where(
        inArray(
          tasks.title,
          DEMO_TASKS.map((t) => t.title),
        ),
      )
      .orderBy(asc(tasks.id));
    expect(seededTasks).toEqual(buildTaskRows(TODAY));

    // События ищем по задачам, а не по id: так заметим дубль, даже если у него другой id.
    const events = await db
      .select({
        id: auditLog.id,
        createdAt: auditLog.createdAt,
        actorType: auditLog.actorType,
        actorMemberId: auditLog.actorMemberId,
        agentId: auditLog.agentId,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        before: auditLog.before,
        after: auditLog.after,
      })
      .from(auditLog)
      .where(
        inArray(
          auditLog.entityId,
          DEMO_TASKS.map((t) => t.id),
        ),
      )
      .orderBy(asc(auditLog.id));
    // В базе у события без агента — null, а в демо-данных поля просто нет.
    expect(events).toEqual(buildEventRows(NOW).map((row) => ({ agentId: null, ...row })));

    const [foreign] = await db
      .select()
      .from(teamMembers)
      .where(eq(teamMembers.id, foreignMemberId));
    expect(foreign?.fullName).toBe("Тестовый участник");
  });
});
