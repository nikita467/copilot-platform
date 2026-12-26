import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import { notifications } from "@/modules/notifications/schema";
import {
  getNotifications,
  getNotificationSummary,
  markAllNotificationsRead,
  markNotificationRead,
  SUMMARY_LIMIT,
} from "@/modules/notifications/service";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

// Работает с настоящей базой: pnpm test:db. Всё, что создаёт, удаляет за собой.

loadLocalEnv();

const me = randomUUID();
const other = randomUUID();
const taskId = randomUUID();
const deletedTaskId = randomUUID();

type Overrides = Partial<typeof notifications.$inferInsert>;

let minute = 0;

/** Каждое следующее уведомление новее предыдущего. */
async function add(title: string, overrides: Overrides = {}): Promise<string> {
  minute += 1;
  const [row] = await getDb()
    .insert(notifications)
    .values({
      recipientId: me,
      type: "task_overdue",
      title,
      body: "Текст",
      createdAt: new Date(Date.UTC(2026, 11, 1, 0, minute)),
      ...overrides,
    })
    .returning({ id: notifications.id });
  return row.id;
}

const titles = (list: { items: { title: string }[] }) => list.items.map((item) => item.title);
const myEvents = () => getDb().select().from(auditLog).where(eq(auditLog.actorMemberId, me));

describe("уведомления с настоящей базой", () => {
  beforeAll(async () => {
    const member = { role: "qa" as const, weeklyCapacityHours: 30 };
    await getDb()
      .insert(teamMembers)
      .values([
        { id: me, fullName: "Тестовый получатель", ...member },
        { id: other, fullName: "Тестовый сосед", ...member },
      ]);
    await getDb()
      .insert(tasks)
      .values([
        { id: taskId, title: "Уведомления: задача" },
        { id: deletedTaskId, title: "Уведомления: удалена", deletedAt: new Date() },
      ]);
  });

  beforeEach(async () => {
    await add("Старое", { taskId });
    await add("Прочитанное", { isRead: true, taskId: deletedTaskId });
    await add("Новое");
    await add("Удалённое", { deletedAt: new Date() });
    await add("Чужое", { recipientId: other });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await getDb()
      .delete(notifications)
      .where(inArray(notifications.recipientId, [me, other]));
    await getDb().delete(auditLog).where(eq(auditLog.actorMemberId, me));
  });

  afterAll(async () => {
    await getDb()
      .delete(tasks)
      .where(inArray(tasks.id, [taskId, deletedTaskId]));
    await getDb()
      .delete(teamMembers)
      .where(inArray(teamMembers.id, [me, other]));
    await closeDb();
  });

  it("фильтр: «Непрочитанные» и «Все», новые сверху, без чужих и удалённых", async () => {
    expect(titles(await getNotifications(me, "unread"))).toEqual(["Новое", "Старое"]);
    expect(titles(await getNotifications(me, "all"))).toEqual(["Новое", "Прочитанное", "Старое"]);
  });

  it("счётчик не зависит от фильтра и не считает чужие и удалённые", async () => {
    const counts = { total: 3, unread: 2 };
    expect((await getNotifications(me, "unread")).counts).toEqual(counts);
    expect((await getNotifications(me, "all")).counts).toEqual(counts);
    expect((await getNotificationSummary(me)).counts).toEqual(counts);
  });

  it("ссылка на задачу есть, а на удалённую задачу — нет", async () => {
    const { items } = await getNotifications(me, "all");
    expect(items.map((item) => item.taskId)).toEqual([null, null, taskId]);
  });

  it("для шапки — только последние пять, счётчик по всем", async () => {
    for (const n of [1, 2, 3, 4]) await add(`Ещё ${n}`);
    const summary = await getNotificationSummary(me);
    expect(summary.items).toHaveLength(SUMMARY_LIMIT);
    expect(titles(summary)).toEqual(["Ещё 4", "Ещё 3", "Ещё 2", "Ещё 1", "Новое"]);
    expect(summary.counts.unread).toBe(6);
  });

  it("«Прочитано» меняет одно уведомление и пишет одно событие, повтор — ничего", async () => {
    const id = await add("Одно");
    expect(await markNotificationRead(id, me)).toEqual({ success: true });
    expect(await markNotificationRead(id, me)).toEqual({ success: true });

    expect((await getNotifications(me, "all")).counts.unread).toBe(2);
    const events = await myEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      entityType: "notification",
      entityId: id,
      action: "updated",
      before: { isRead: false },
      after: { isRead: true },
    });
  });

  it("чужое уведомление отметить нельзя", async () => {
    const id = await add("Чужое 2", { recipientId: other });
    expect(await markNotificationRead(id, me)).toEqual({ success: false, notFound: true });
    expect((await getNotifications(other, "unread")).counts.unread).toBe(2);
    expect(await myEvents()).toHaveLength(0);
  });

  it("«Прочитать все»: только свои, событие на каждое, повтор ничего не пишет", async () => {
    expect(await markAllNotificationsRead(me)).toBe(2);
    expect(await markAllNotificationsRead(me)).toBe(0);

    expect((await getNotifications(me, "unread")).items).toEqual([]);
    expect((await getNotifications(other, "unread")).counts.unread).toBe(1);
    expect(await myEvents()).toHaveLength(2);
  });

  it("если журнал не записался, уведомления остаются непрочитанными", async () => {
    vi.spyOn(auditRepository, "insertAuditEvent").mockRejectedValue(new Error("журнал сломан"));
    await expect(markAllNotificationsRead(me)).rejects.toThrow("журнал сломан");
    expect((await getNotifications(me, "unread")).counts.unread).toBe(2);
  });
});
