import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { toLocalIsoDate } from "@/lib/date";
import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { auditLog } from "@/modules/audit/schema";
import type { Actor } from "@/modules/auth/permissions";
import { knowledgeEntries } from "@/modules/knowledge/schema";
import { getWeeklyReport } from "@/modules/reports/service";
import { convertToKnowledgeEntry, convertToTask } from "@/modules/rooms/outcome-service";
import { roomAgendaItems, roomOutcomes, rooms } from "@/modules/rooms/schema";
import { tasks } from "@/modules/tasks/schema";
import { getTaskList } from "@/modules/tasks/service";
import { getTeamLoad } from "@/modules/team/service";
import { DEMO_TASKS, demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { DEMO_HISTORY } from "@/seed/demo-history";
import { AGENDA_IDS, ROOM_IDS } from "@/seed/demo-rooms";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const DAY_MS = 24 * 60 * 60 * 1000;
const NIKITA: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };
const DECISION = {
  roomId: ROOM_IDS.release,
  kind: "agenda_item",
  id: AGENDA_IDS.onboarding,
} as const;

/** Задачу и запись, сделанные тестом, seed не тронет: убираем сами вместе с их событиями. */
async function reset() {
  const db = getDb();
  const made = await db.select().from(roomOutcomes);
  await db.delete(roomOutcomes);
  const taskIds = made.flatMap(({ taskId }) => taskId ?? []);
  const entryIds = made.flatMap(({ knowledgeEntryId }) => knowledgeEntryId ?? []);
  const ids = [...taskIds, ...entryIds, ...made.map(({ id }) => id)];
  if (ids.length > 0) await db.delete(auditLog).where(inArray(auditLog.entityId, ids));
  if (taskIds.length > 0) await db.delete(tasks).where(inArray(tasks.id, taskIds));
  if (entryIds.length > 0) {
    await db.delete(knowledgeEntries).where(inArray(knowledgeEntries.id, entryIds));
  }
  await seedDemoDataForTests(db, new Date());
}

beforeEach(reset);
afterAll(async () => {
  await reset();
  await closeDb();
});

const report = () => getWeeklyReport(new Date());
const roomOf = async (id: string) => (await report()).rooms.find((room) => room.id === id);

describe("отчёт за неделю", () => {
  it("числа те же, что в разделах: задачи, просрочка, загрузка, конверсия", async () => {
    const now = new Date();
    const today = toLocalIsoDate(now);
    const result = await getWeeklyReport(now);
    const list = await getTaskList({ status: "all", sort: "due", today });
    const overdue = await getTaskList({ status: "overdue", sort: "due", today });

    expect(result.period).toEqual({
      from: toLocalIsoDate(new Date(now.getTime() - 7 * DAY_MS)),
      to: today,
    });
    expect(result.tasks.total).toBe(list.total);
    expect(result.tasks.byStatus.reduce((sum, { count }) => sum + count, 0)).toBe(list.total);
    for (const { status, count } of result.tasks.byStatus) {
      const closedEarlier = status === "done" ? DEMO_HISTORY.length : 0;
      const expected = DEMO_TASKS.filter((task) => task.status === status).length;
      expect(count).toBe(expected + closedEarlier);
    }
    expect(overdue.items.length).toBeGreaterThan(0);
    expect(result.tasks.overdue).toEqual(overdue.items);
    expect(result.load).toEqual(await getTeamLoad());
    expect(result.conversion).toMatchObject({ latest: { value: 51 }, change: -11 });
  });

  it("задача, сделанная из решения, есть и в созданных, и в итогах комнаты", async () => {
    const converted = await convertToTask(
      DECISION,
      {
        title: "Анимации онбординга",
        assigneeId: null,
        estimateHours: null,
        dueDate: null,
        status: "todo",
        riceReach: null,
        riceImpact: null,
        riceConfidence: null,
        riceEffort: null,
      },
      NIKITA,
    );
    expect(converted.status).toBe("created");
    const { tasks: reported } = await report();
    expect(reported.created.map(({ title }) => title)).toContain("Анимации онбординга");
    expect((await roomOf(ROOM_IDS.release))?.outcomes).toMatchObject([
      { kind: "task", title: "Анимации онбординга" },
    ]);
  });
});

describe("итоги комнат", () => {
  it("решение с задачей и оценкой; комнаты без итогов в отчёте нет", async () => {
    expect(await roomOf(ROOM_IDS.release)).toMatchObject({
      title: "Планирование релиза 2.0",
      type: "planning",
      decisions: [{ taskId: demoTaskId(3), taskTitle: "Новый онбординг", hours: 10 }],
      outcomes: [],
    });
    expect(await roomOf(ROOM_IDS.retro)).toBeUndefined();
  });

  it("решение старше недели, удалённые комната и задача не попадают", async () => {
    const db = getDb();
    const gone = { deletedAt: new Date() };
    await db
      .update(roomAgendaItems)
      .set({ decidedAt: new Date(Date.now() - 8 * DAY_MS) })
      .where(eq(roomAgendaItems.id, AGENDA_IDS.onboarding));
    expect(await roomOf(ROOM_IDS.release)).toBeUndefined();

    await seedDemoDataForTests(db, new Date());
    await db.update(rooms).set(gone).where(eq(rooms.id, ROOM_IDS.release));
    expect(await roomOf(ROOM_IDS.release)).toBeUndefined();

    await seedDemoDataForTests(db, new Date());
    await db
      .update(tasks)
      .set(gone)
      .where(eq(tasks.id, demoTaskId(3)));
    expect(await roomOf(ROOM_IDS.release)).toBeUndefined();
  });

  it("запись удалили — в итогах её нет, решение остаётся", async () => {
    await convertToKnowledgeEntry(
      DECISION,
      { title: "Договорённость о релизе", type: "agreement", body: "Текст" },
      NIKITA,
    );
    expect((await roomOf(ROOM_IDS.release))?.outcomes).toHaveLength(1);
    await getDb()
      .update(knowledgeEntries)
      .set({ deletedAt: new Date() })
      .where(eq(knowledgeEntries.title, "Договорённость о релизе"));
    expect(await roomOf(ROOM_IDS.release)).toMatchObject({ decisions: [{}], outcomes: [] });
  });
});
