import { randomUUID } from "node:crypto";

import { asc, eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { toLocalIsoDate } from "@/lib/date";
import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import type { Actor } from "@/modules/auth/permissions";
import { sprints, sprintTasks } from "@/modules/sprints/schema";
import {
  addSprintTasks,
  closeSprint,
  createSprint,
  getSprintBurndownView,
  getSprintCandidates,
  getSprintDayView,
  getSprintList,
  getSprintView,
  getTaskSprint,
  removeSprintTask,
  updateSprint,
} from "@/modules/sprints/service";
import { changeTaskStatus } from "@/modules/tasks/service";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { SPRINT_IDS } from "@/seed/demo-sprints";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

// Журнал настоящий, но его можно один раз «сломать», чтобы проверить откат.
vi.mock("@/modules/audit/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof auditRepository>();
  return { ...actual, insertAuditEvent: vi.fn(actual.insertAuditEvent) };
});

loadLocalEnv();

const OWNER: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };
const MEMBER: Actor = { memberId: MEMBER_IDS.alina, role: "member" };
const VIEWER: Actor = { memberId: MEMBER_IDS.denis, role: "viewer" };
const { current: CURRENT, closed: CLOSED } = SPRINT_IDS;
const SPRINT_EVENTS = inArray(auditLog.entityType, ["sprint", "sprint_task"]);
/** «Новый онбординг» и «Опрос пользователей»: в бэклоге и не в спринте. */
const [FREE, FREE_2] = [demoTaskId(3), demoTaskId(7)];
const IN_CURRENT = demoTaskId(6);
const DONE = demoTaskId(11);
// Далеко от демо-спринтов, в какой бы день ни запустили тесты.
const FUTURE = { title: "Спринт 99", goal: null, startDate: "2090-01-02", endDate: "2090-01-15" };

/** База тестовая (ADR 0004): убираем все спринты, их события и правки задач и загружаем демо. */
async function reset() {
  const db = getDb();
  await db.delete(auditLog).where(SPRINT_EVENTS);
  await db.delete(sprintTasks);
  await db.delete(sprints);
  await seedDemoDataForTests(db, new Date());
}

const today = () => toLocalIsoDate(new Date());
const events = () =>
  getDb()
    .select({
      action: auditLog.action,
      entityType: auditLog.entityType,
      actorType: auditLog.actorType,
      actorMemberId: auditLog.actorMemberId,
      before: auditLog.before,
      after: auditLog.after,
    })
    .from(auditLog)
    .where(SPRINT_EVENTS)
    .orderBy(asc(auditLog.createdAt));
const snapshot = async () => ({
  sprints: await getDb().select().from(sprints).orderBy(asc(sprints.id)),
  tasks: await getDb().select().from(sprintTasks).orderBy(asc(sprintTasks.id)),
  events: await events(),
});
const view = async (id: string) => {
  const sprint = await getSprintView(id, today());
  if (!sprint) throw new Error("спринт не найден");
  return sprint;
};
const taskIn = async (id: string, taskId: string) =>
  (await view(id)).tasks.find((task) => task.taskId === taskId);
async function createFuture(): Promise<string> {
  const result = await createSprint(FUTURE, OWNER);
  if (result.status !== "created") throw new Error(result.status);
  return result.id;
}

beforeEach(reset);
afterAll(async () => {
  await reset();
  await closeDb();
});

describe("чтение", () => {
  it("список: текущий и закрытый, итоги закрытого — на момент закрытия", async () => {
    const [current, closed] = await getSprintList(today());
    expect(current).toMatchObject({ id: CURRENT, title: "Спринт 25", state: "active" });
    expect(current.totals).toMatchObject({ tasks: 9, done: 3 });
    // Две задачи закрыли уже после спринта: в нём они не готовы.
    expect(closed).toMatchObject({ id: CLOSED, state: "closed", totals: { tasks: 6, done: 4 } });
  });

  it("страница: недоделанные с пометкой, убранная задача отдельно", async () => {
    const closed = await view(CLOSED);
    expect(closed.tasks.filter((task) => task.unfinished).map(({ title }) => title)).toEqual([
      "Проверка выписок",
      "Цели на квартал",
    ]);
    const current = await view(CURRENT);
    expect(current.removed).toMatchObject([{ title: "Тёмная тема", removedBy: "Артём" }]);
    expect(current.tasks.map(({ title }) => title)).not.toContain("Тёмная тема");
    expect(await taskIn(CURRENT, demoTaskId(9))).toMatchObject({ addedLater: true });
    expect(await getSprintView(randomUUID(), today())).toBeNull();
  });

  it("можно добавить только неготовые задачи не из открытых спринтов", async () => {
    const ids = (await getSprintCandidates(today())).map(({ id }) => id);
    expect(ids).toEqual(expect.arrayContaining([FREE, FREE_2, demoTaskId(5)]));
    for (const id of [IN_CURRENT, DONE]) expect(ids).not.toContain(id);
  });

  it("карточка задачи: открытый спринт важнее закрытого, убранная — без спринта", async () => {
    expect(await getTaskSprint(demoTaskId(111))).toEqual({ id: CURRENT, title: "Спринт 25" });
    expect(await getTaskSprint(demoTaskId(107))).toEqual({ id: CLOSED, title: "Спринт 24" });
    expect(await getTaskSprint(demoTaskId(5))).toBeNull();
  });
});

describe("день спринта", () => {
  const tasksOf = async (name: string, day: string | null = null, id = CURRENT) =>
    (await getSprintDayView(id, day, today()))?.people.find((person) => person.name === name)
      ?.tasks;

  it("смена статуса через сервис видна сегодня, у исполнителя", async () => {
    expect(await tasksOf("Артём")).not.toContainEqual(
      expect.objectContaining({ taskId: IN_CURRENT }),
    );
    await changeTaskStatus(IN_CURRENT, "in_progress", OWNER);
    expect(await tasksOf("Артём")).toContainEqual(
      expect.objectContaining({
        taskId: IN_CURRENT,
        status: "in_progress",
        events: [expect.objectContaining({ type: "status", status: "in_progress" })],
      }),
    );
  });

  it("убранная сегодня задача остаётся в сегодняшнем дне", async () => {
    await removeSprintTask(CURRENT, IN_CURRENT, MEMBER);
    expect(await tasksOf("Артём")).toContainEqual(
      expect.objectContaining({
        taskId: IN_CURRENT,
        events: [expect.objectContaining({ type: "removed" })],
      }),
    );
  });

  it("закрытый: по умолчанию день закрытия, недоделанная ещё в работе", async () => {
    const day = await getSprintDayView(CLOSED, null, today());
    const { closedAt, endDate } = (await view(CLOSED)) ?? {};
    expect(day).toMatchObject({ kind: "past", date: toLocalIsoDate(new Date(closedAt!)) });
    expect(await tasksOf("Денис", null, CLOSED)).toMatchObject([
      { taskId: demoTaskId(111), status: "in_progress" },
    ]);
    expect(await getSprintDayView(CLOSED, endDate!, today())).toMatchObject({
      kind: "closed",
      people: [],
    });
  });

  it("пустой спринт — без людей, неизвестный — null", async () => {
    const id = await createFuture();
    expect(await getSprintDayView(id, null, today())).toMatchObject({
      date: FUTURE.startDate,
      kind: "future",
      people: [],
    });
    expect(await getSprintDayView(randomUUID(), null, today())).toBeNull();
  });
});

describe("остаток часов", () => {
  const burndown = async (id: string) => {
    const result = await getSprintBurndownView(id, today());
    if (!result) throw new Error("спринт не найден");
    return result;
  };

  it("сходится с итогами в шапке спринта", async () => {
    for (const id of [CURRENT, CLOSED]) {
      const { now, planned, days } = await burndown(id);
      const { totals } = await view(id);
      expect(now.planned + now.added).toBe(totals.hours - totals.doneHours);
      expect(planned.hours).toBeGreaterThan(0);
      expect(days).toHaveLength(10);
    }
    // В «Спринте 25» «Тёмную тему» убрали. Добавленных по ходу две или три: в понедельник
    // и вторник первая из них попадает ещё в планирование. Сверяем с пометками в списке задач.
    const marked = (await view(CURRENT)).tasks.filter(({ addedLater }) => addedLater).length;
    expect(marked).toBeGreaterThanOrEqual(2);
    expect(await burndown(CURRENT)).toMatchObject({
      added: { tasks: marked },
      removed: { tasks: 1 },
    });
  });

  it("«Готово» снимает часы задачи, возврат в работу возвращает", async () => {
    const before = (await burndown(CURRENT)).now;
    const hours = (await taskIn(CURRENT, IN_CURRENT))!.estimateHours!;
    await changeTaskStatus(IN_CURRENT, "in_progress", OWNER);
    expect((await burndown(CURRENT)).now).toEqual(before);
    await changeTaskStatus(IN_CURRENT, "done", OWNER);
    expect((await burndown(CURRENT)).now.planned).toBe(before.planned - hours);
    await changeTaskStatus(IN_CURRENT, "in_progress", OWNER);
    expect((await burndown(CURRENT)).now).toEqual(before);
    await getDb().delete(auditLog).where(eq(auditLog.entityId, IN_CURRENT));
  });

  it("будущий — без факта, неизвестный — null", async () => {
    const id = await createFuture();
    expect(await addSprintTasks(id, [FREE], MEMBER)).toMatchObject({ status: "added" });
    const { days, planned } = await burndown(id);
    expect(planned.tasks).toBe(1);
    expect(days.every(({ left }) => left === null)).toBe(true);
    expect(await getSprintBurndownView(randomUUID(), today())).toBeNull();
  });
});

describe("права", () => {
  it("участник не создаёт, не правит и не закрывает; наблюдатель не делает ничего", async () => {
    const before = await snapshot();
    for (const actor of [MEMBER, VIEWER]) {
      expect(await createSprint(FUTURE, actor)).toEqual({ status: "role_forbidden" });
      expect(await updateSprint(CURRENT, FUTURE, actor)).toEqual({ status: "role_forbidden" });
      expect(await closeSprint(CURRENT, actor)).toBe("role_forbidden");
    }
    expect(await addSprintTasks(CURRENT, [FREE], VIEWER)).toEqual({ status: "role_forbidden" });
    expect(await removeSprintTask(CURRENT, IN_CURRENT, VIEWER)).toBe("role_forbidden");
    expect(await snapshot()).toEqual(before);
  });
});

describe("создание и правка", () => {
  it("создаёт спринт и пишет событие", async () => {
    const id = await createFuture();
    expect(await view(id)).toMatchObject({ ...FUTURE, state: "planned", createdBy: "Никита" });
    expect(await events()).toEqual([
      {
        action: "created",
        entityType: "sprint",
        actorType: "human",
        actorMemberId: OWNER.memberId,
        before: null,
        after: FUTURE,
      },
    ]);
  });

  it("даты не пересекаются даже одним днём; следующий день свободен", async () => {
    await createFuture();
    const next = { ...FUTURE, title: "Следующий", endDate: "2090-01-29" };
    expect(await createSprint({ ...next, startDate: "2090-01-15" }, OWNER)).toEqual({
      status: "overlap",
      title: FUTURE.title,
      startDate: FUTURE.startDate,
      endDate: FUTURE.endDate,
    });
    expect(await createSprint({ ...next, startDate: "2090-01-16" }, OWNER)).toMatchObject({
      status: "created",
    });
  });

  it("закрытый спринт даты не занимает", async () => {
    await closeSprint(await createFuture(), OWNER);
    expect(await createSprint(FUTURE, OWNER)).toMatchObject({ status: "created" });
  });

  it("два спринта на одни дни одновременно: создаётся один", async () => {
    const results = await Promise.all([createSprint(FUTURE, OWNER), createSprint(FUTURE, OWNER)]);
    expect(results.map(({ status }) => status).sort()).toEqual(["created", "overlap"]);
  });

  it("правка пишет только изменённое; без изменений — ничего", async () => {
    const id = await createFuture();
    expect(await updateSprint(id, FUTURE, OWNER)).toEqual({ status: "no_changes" });
    // Сдвиг на день пересекается только с самим собой.
    const moved = { ...FUTURE, startDate: "2090-01-03", goal: "Цель" };
    expect(await updateSprint(id, moved, OWNER)).toEqual({ status: "updated" });
    expect((await events()).at(-1)).toMatchObject({
      action: "updated",
      before: { startDate: "2090-01-02", goal: null },
      after: { startDate: "2090-01-03", goal: "Цель" },
    });
    const { startDate, endDate } = await view(CURRENT);
    expect(await updateSprint(id, { ...FUTURE, startDate, endDate }, OWNER)).toMatchObject({
      status: "overlap",
      title: "Спринт 25",
    });
    expect(await updateSprint(randomUUID(), FUTURE, OWNER)).toEqual({ status: "not_found" });
  });
});

describe("задачи", () => {
  it("участник добавляет несколько задач сразу, у каждой своё событие", async () => {
    expect(await addSprintTasks(CURRENT, [FREE, FREE_2, FREE], MEMBER)).toEqual({
      status: "added",
      count: 2,
    });
    expect(await taskIn(CURRENT, FREE)).toMatchObject({ addedLater: true });
    const log = await events();
    expect(log).toHaveLength(2);
    expect(log.map(({ after }) => after)).toEqual(
      expect.arrayContaining([
        { sprintId: CURRENT, taskId: FREE },
        { sprintId: CURRENT, taskId: FREE_2 },
      ]),
    );
    expect(log[0]).toMatchObject({ action: "created", actorMemberId: MEMBER.memberId });
  });

  it("одна неподходящая задача — не добавляется ни одной", async () => {
    const future = await createFuture();
    const before = await snapshot();
    const add = (...ids: string[]) => addSprintTasks(future, ids, MEMBER);
    expect(await add(FREE, DONE)).toEqual({ status: "task_done", title: "Сравнить конкурентов" });
    expect(await add(FREE, IN_CURRENT)).toEqual({
      status: "task_planned",
      title: "Баг с историей переводов",
    });
    expect(await add(FREE, randomUUID())).toEqual({ status: "task_not_found" });
    expect(await add()).toEqual({ status: "task_not_found" });
    expect(await addSprintTasks(randomUUID(), [FREE], MEMBER)).toEqual({ status: "not_found" });
    expect(await snapshot()).toEqual(before);
  });

  it("одну задачу одновременно в два спринта: попадает в один", async () => {
    const future = await createFuture();
    const results = await Promise.all([
      addSprintTasks(CURRENT, [FREE, FREE_2], MEMBER),
      addSprintTasks(future, [FREE_2, FREE], OWNER),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual(["added", "task_planned"]);
  });

  it("убранная остаётся в истории, вернуть её можно; второй раз не убрать", async () => {
    expect(await removeSprintTask(CURRENT, IN_CURRENT, MEMBER)).toBe("removed");
    expect(await removeSprintTask(CURRENT, IN_CURRENT, MEMBER)).toBe("task_not_found");
    expect(await taskIn(CURRENT, IN_CURRENT)).toBeUndefined();
    expect((await view(CURRENT)).removed[0]).toMatchObject({
      taskId: IN_CURRENT,
      removedBy: "Алина",
    });
    expect(await events()).toMatchObject([
      { action: "deleted", before: { sprintId: CURRENT, taskId: IN_CURRENT }, after: null },
    ]);
    expect(await addSprintTasks(CURRENT, [IN_CURRENT], MEMBER)).toMatchObject({ status: "added" });
    const rows = await getDb().select().from(sprintTasks).where(eq(sprintTasks.taskId, IN_CURRENT));
    expect(rows).toHaveLength(2);
  });
});

describe("закрытие", () => {
  it("недоделанная остаётся с пометкой, даже когда её доделали в другом спринте", async () => {
    expect(await closeSprint(CURRENT, OWNER)).toBe("closed");
    expect(await taskIn(CURRENT, IN_CURRENT)).toMatchObject({ status: "todo", unfinished: true });
    const before = (await view(CURRENT)).totals;

    const future = await createFuture();
    expect(await addSprintTasks(future, [IN_CURRENT], OWNER)).toMatchObject({ status: "added" });
    await changeTaskStatus(IN_CURRENT, "done", OWNER);

    expect(await taskIn(CURRENT, IN_CURRENT)).toMatchObject({ status: "todo", unfinished: true });
    expect((await view(CURRENT)).totals).toEqual(before);
    expect(await taskIn(future, IN_CURRENT)).toMatchObject({ status: "done", unfinished: false });
    const demoTask = eq(auditLog.entityId, IN_CURRENT);
    await getDb().delete(auditLog).where(demoTask);
  });

  it("закрытый спринт не меняется и не открывается", async () => {
    const before = await snapshot();
    expect(await closeSprint(CLOSED, OWNER)).toBe("already_closed");
    expect(await updateSprint(CLOSED, FUTURE, OWNER)).toEqual({ status: "closed" });
    expect(await addSprintTasks(CLOSED, [FREE], OWNER)).toEqual({ status: "closed" });
    expect(await removeSprintTask(CLOSED, demoTaskId(107), OWNER)).toBe("closed");
    expect(await closeSprint(randomUUID(), OWNER)).toBe("not_found");
    expect(await snapshot()).toEqual(before);
  });
});

it("журнал не записался — изменения тоже нет", async () => {
  const before = await snapshot();
  const fail = () =>
    vi.mocked(auditRepository.insertAuditEvent).mockRejectedValueOnce(new Error("журнал"));
  for (const change of [
    () => createSprint(FUTURE, OWNER),
    () => closeSprint(CURRENT, OWNER),
    () => addSprintTasks(CURRENT, [FREE], OWNER),
    () => removeSprintTask(CURRENT, IN_CURRENT, OWNER),
  ]) {
    fail();
    await expect(change()).rejects.toThrow("журнал");
  }
  expect(await snapshot()).toEqual(before);
});

it("повторный seed не трогает свой спринт с теми же датами, но убирает из него демо-задачи", async () => {
  const { startDate, endDate } = await view(CURRENT);
  await closeSprint(CURRENT, OWNER);
  const mine = await createSprint({ ...FUTURE, startDate, endDate }, OWNER);
  if (mine.status !== "created") throw new Error(mine.status);
  await addSprintTasks(mine.id, [FREE], OWNER);

  await seedDemoDataForTests(getDb(), new Date());

  expect(await view(mine.id)).toMatchObject({ title: FUTURE.title, tasks: [] });
  expect(await view(CURRENT)).toMatchObject({ state: "active", totals: { tasks: 9 } });
  // Событие о закрытии демо-спринта спорило бы с тем, что он снова открыт.
  const closing = await getDb().select().from(auditLog).where(eq(auditLog.entityId, CURRENT));
  expect(closing).toEqual([]);
});
