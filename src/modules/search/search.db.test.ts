import { randomUUID } from "node:crypto";

import { inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { searchEverything } from "@/modules/search/service";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

// Работает с настоящей базой: pnpm test:db. Всё, что создаёт, удаляет за собой.
// Слово-метка (MARK) в каждой записи отделяет тестовые данные от остальных в базе.

loadLocalEnv();

const today = "2026-12-10";
const MARK = `пзк${randomUUID().slice(0, 8)}`;

const memberId = randomUUID();
const deletedMemberId = randomUUID();
const taskIds = {
  payment: randomUUID(),
  percent: randomUUID(),
  underscore: randomUUID(),
  plain: randomUUID(),
  deleted: randomUUID(),
};

const titles = (results: Awaited<ReturnType<typeof searchEverything>>) =>
  results.tasks.map((t) => t.title).sort();

describe("поиск с настоящей базой", () => {
  beforeAll(async () => {
    const db = getDb();
    await db.insert(teamMembers).values([
      { id: memberId, fullName: `Олеся ${MARK} Поискова`, role: "qa", weeklyCapacityHours: 30 },
      {
        id: deletedMemberId,
        fullName: `Удалённый ${MARK}`,
        role: "qa",
        weeklyCapacityHours: 30,
        deletedAt: new Date(),
      },
    ]);
    const task = (id: string, title: string, deletedAt: Date | null = null) => ({
      id,
      title,
      assigneeId: memberId,
      status: "todo" as const,
      deletedAt,
    });
    await db
      .insert(tasks)
      .values([
        task(taskIds.payment, `Упростить ЭКРАН Оплаты ${MARK}`),
        task(taskIds.percent, `Скидка 100% ${MARK}`),
        task(taskIds.underscore, `Поле user_id ${MARK}`),
        task(taskIds.plain, `Поле userXid ${MARK}`),
        task(taskIds.deleted, `Удалённая оплата ${MARK}`, new Date()),
      ]);
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(tasks).where(inArray(tasks.id, Object.values(taskIds)));
    await db.delete(teamMembers).where(inArray(teamMembers.id, [memberId, deletedMemberId]));
    await closeDb();
  });

  it("находит задачу по части названия без учёта регистра, в том числе в кириллице", async () => {
    const results = await searchEverything(`экран оплаты ${MARK}`.toUpperCase(), today);
    expect(titles(results)).toEqual([`Упростить ЭКРАН Оплаты ${MARK}`]);
    expect(results.tasks[0]).toMatchObject({
      displayStatus: "todo",
      assigneeName: `Олеся ${MARK} Поискова`,
    });
  });

  it("находит человека по части имени; удалённого — нет", async () => {
    const results = await searchEverything(MARK, today);
    expect(results.people.map((p) => p.fullName)).toEqual([`Олеся ${MARK} Поискова`]);
  });

  it("удалённая задача не находится", async () => {
    const results = await searchEverything(`оплат`, today);
    expect(results.tasks.map((t) => t.id)).not.toContain(taskIds.deleted);
  });

  it("«%» ищется буквально, а не как «что угодно»", async () => {
    const results = await searchEverything(`% ${MARK}`, today);
    expect(titles(results)).toEqual([`Скидка 100% ${MARK}`]);
  });

  it("«_» ищется буквально, а не как «любой символ»", async () => {
    const results = await searchEverything(`user_id ${MARK}`, today);
    expect(titles(results)).toEqual([`Поле user_id ${MARK}`]);
  });

  it("попытка SQL-инъекции — просто текст: ничего не найдено, таблица на месте", async () => {
    const results = await searchEverything("'; drop table tasks; --", today);
    expect(results).toEqual({ tasks: [], people: [] });

    const [{ count }] = await getDb()
      .select({ count: sql<number>`count(*)::int` })
      .from(tasks)
      .where(inArray(tasks.id, Object.values(taskIds)));
    expect(count).toBe(Object.values(taskIds).length);
  });
});
