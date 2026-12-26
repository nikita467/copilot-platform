import { randomUUID } from "node:crypto";

import { asc, eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import type { Actor } from "@/modules/auth/permissions";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import { knowledgeEntries } from "@/modules/knowledge/schema";
import {
  convertToKnowledgeEntry,
  convertToTask,
  type OutcomeSource,
} from "@/modules/rooms/outcome-service";
import { deleteRetroCard } from "@/modules/rooms/retro-service";
import {
  roomAgendaItems,
  roomOutcomes,
  roomParticipants,
  roomRetroCards,
  rooms,
  roomVotes,
} from "@/modules/rooms/schema";
import { closeRoom, getRoomView } from "@/modules/rooms/service";
import type { CreateTaskInput } from "@/modules/tasks/create-task-schema";
import { tasks } from "@/modules/tasks/schema";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { AGENDA_IDS, ROOM_IDS } from "@/seed/demo-rooms";
import { seedDemoDataForTests } from "@/seed/test-seed";
import type { AppRole } from "@/modules/users/schema";

// Итоги комнаты → задача или запись, с настоящей базой: pnpm test:db.
// Перезаписывает демо-данные, как pnpm db:seed.

// Журнал настоящий, но его можно «сломать», чтобы проверить откат.
vi.mock("@/modules/audit/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof auditRepository>();
  return { ...actual, insertAuditEvent: vi.fn(actual.insertAuditEvent) };
});

loadLocalEnv();

/** Планирование: Никита, Алина, Артём, Денис. Ретро: Никита, Алина, Мария, Денис. */
const { nikita, alina, artem, maria } = MEMBER_IDS;
/** Тесты комнат проверяют правила комнаты; роль везде «участник», кроме тестов про роль. */
const as = (memberId: string, role: AppRole = "member"): Actor => ({ memberId, role });
const ONBOARDING_TASK = demoTaskId(3);
const DECISION: OutcomeSource = {
  roomId: ROOM_IDS.release,
  kind: "agenda_item",
  id: AGENDA_IDS.onboarding,
};

const taskInput = (title: string, patch: Partial<CreateTaskInput> = {}): CreateTaskInput => ({
  title,
  assigneeId: null,
  estimateHours: null,
  dueDate: null,
  status: "todo",
  riceReach: null,
  riceImpact: null,
  riceConfidence: null,
  riceEffort: null,
  ...patch,
});

const entryInput = { title: "Договорённость о тестах", type: "agreement", body: "Текст" } as const;

/** Задачи и записи, сделанные тестами, убираем вместе с итогами: они не демо и seed их не тронет. */
async function reset() {
  const db = getDb();
  const made = await db.select().from(roomOutcomes);
  await db.delete(roomOutcomes);
  const taskIds = made.flatMap(({ taskId }) => (taskId ? [taskId] : []));
  const entryIds = made.flatMap(({ knowledgeEntryId }) =>
    knowledgeEntryId ? [knowledgeEntryId] : [],
  );
  if (taskIds.length > 0) await db.delete(tasks).where(inArray(tasks.id, taskIds));
  if (entryIds.length > 0) {
    await db.delete(knowledgeEntries).where(inArray(knowledgeEntries.id, entryIds));
  }
  await db.delete(auditLog).where(inArray(auditLog.entityType, ["room", "room_outcome"]));
  await db.delete(roomRetroCards);
  await db.delete(roomVotes);
  await db.delete(roomAgendaItems);
  await db.delete(roomParticipants);
  await db.delete(rooms);
  await seedDemoDataForTests(db, new Date());
}

/** Всё, что может создать превращение, — чтобы убедиться, что отказ ничего не создал. */
async function snapshot() {
  const db = getDb();
  return {
    tasks: await db.select({ id: tasks.id }).from(tasks).orderBy(asc(tasks.id)),
    entries: await db
      .select({ id: knowledgeEntries.id })
      .from(knowledgeEntries)
      .orderBy(asc(knowledgeEntries.id)),
    outcomes: await db.select().from(roomOutcomes).orderBy(asc(roomOutcomes.id)),
    events: await db.select({ id: auditLog.id }).from(auditLog).orderBy(asc(auditLog.id)),
  };
}

const eventsFor = (entityId: string) =>
  getDb()
    .select({
      action: auditLog.action,
      entityType: auditLog.entityType,
      actorType: auditLog.actorType,
      actorMemberId: auditLog.actorMemberId,
      after: auditLog.after,
    })
    .from(auditLog)
    .where(eq(auditLog.entityId, entityId));

async function firstCard(memberId = nikita) {
  const view = await getRoomView(ROOM_IDS.retro, as(memberId));
  const card = view?.retroCards[0];
  if (!card) throw new Error("нет карточки");
  return { source: { roomId: ROOM_IDS.retro, kind: "retro_card", id: card.id } as const, card };
}

beforeEach(reset);
afterAll(async () => {
  await reset();
  await closeDb();
});

describe("решение → задача", () => {
  it("создаёт задачу, связь и события; задачу из повестки не трогает", async () => {
    const [before] = await getDb().select().from(tasks).where(eq(tasks.id, ONBOARDING_TASK));

    const result = await convertToTask(DECISION, taskInput("Анимации онбординга"), as(alina));
    if (result.status !== "created") throw new Error(result.status);

    const [created] = await getDb().select().from(tasks).where(eq(tasks.id, result.id));
    expect(created).toMatchObject({ title: "Анимации онбординга", status: "todo" });
    // Итоговые 10 ч из решения в оценку не попадают: её задаёт только человек в форме.
    expect(created?.estimateHours).toBeNull();
    const [after] = await getDb().select().from(tasks).where(eq(tasks.id, ONBOARDING_TASK));
    expect(after).toEqual(before);

    expect(await eventsFor(result.id)).toMatchObject([
      { action: "created", entityType: "task", actorType: "human", actorMemberId: alina },
    ]);
    const [outcome] = await getDb().select().from(roomOutcomes);
    expect(await eventsFor(outcome.id)).toEqual([
      {
        action: "created",
        entityType: "room_outcome",
        actorType: "human",
        actorMemberId: alina,
        after: {
          roomId: ROOM_IDS.release,
          agendaItemId: AGENDA_IDS.onboarding,
          retroCardId: null,
          kind: "task",
          taskId: result.id,
          knowledgeEntryId: null,
        },
      },
    ]);

    const view = await getRoomView(ROOM_IDS.release, as(nikita));
    expect(view?.agenda[0].outcomes).toEqual([
      { kind: "task", targetId: result.id, title: "Анимации онбординга", deleted: false },
    ]);
  });

  it("повторно — отказ без новой задачи; запись из того же решения — можно", async () => {
    await convertToTask(DECISION, taskInput("Первая"), as(nikita));
    const before = await snapshot();

    expect(await convertToTask(DECISION, taskInput("Вторая"), as(alina))).toEqual({
      status: "already_converted",
    });
    expect(await snapshot()).toEqual(before);

    const entry = await convertToKnowledgeEntry(DECISION, entryInput, as(alina));
    expect(entry.status).toBe("created");
    expect((await getRoomView(ROOM_IDS.release, as(nikita)))?.agenda[0].outcomes).toHaveLength(2);
  });

  it("двойной клик одновременно: задача одна", async () => {
    const results = await Promise.all([
      convertToTask(DECISION, taskInput("Клик 1"), as(nikita)),
      convertToTask(DECISION, taskInput("Клик 2"), as(nikita)),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual(["already_converted", "created"]);
    expect(await getDb().select().from(roomOutcomes)).toHaveLength(1);
  });

  it("решения нет, не участник, чужая комната, нет источника — отказ без изменений", async () => {
    const before = await snapshot();
    const input = taskInput("Не создастся");

    expect(
      await convertToTask({ ...DECISION, id: AGENDA_IDS.darkTheme }, input, as(nikita)),
    ).toEqual({
      status: "no_decision",
    });
    expect(await convertToTask(DECISION, input, as(maria))).toEqual({ status: "forbidden" });
    expect(await convertToTask({ ...DECISION, roomId: ROOM_IDS.retro }, input, as(nikita))).toEqual(
      {
        status: "not_found",
      },
    );
    expect(await convertToTask({ ...DECISION, id: randomUUID() }, input, as(nikita))).toEqual({
      status: "not_found",
    });

    expect(await snapshot()).toEqual(before);
  });

  it("неизвестный исполнитель — ошибка у поля, ничего не создано", async () => {
    const before = await snapshot();
    const result = await convertToTask(
      DECISION,
      taskInput("С исполнителем", { assigneeId: randomUUID() }),
      as(nikita),
    );
    expect(result).toMatchObject({
      status: "invalid",
      fieldErrors: { assigneeId: expect.any(String) },
    });
    expect(await snapshot()).toEqual(before);
  });
});

describe("роль наблюдателя", () => {
  it("участник комнаты с ролью «наблюдатель» не создаёт ни задачу, ни запись", async () => {
    const before = await snapshot();
    const viewer = as(alina, "viewer");
    const forbidden = { status: "role_forbidden" };

    expect(await convertToTask(DECISION, taskInput("Нельзя"), viewer)).toEqual(forbidden);
    expect(await convertToKnowledgeEntry(DECISION, entryInput, viewer)).toEqual(forbidden);
    expect(await snapshot()).toEqual(before);
  });
});

describe("карточка ретро → запись", () => {
  it("создаёт запись и показывает её у карточки", async () => {
    const { source, card } = await firstCard();
    const result = await convertToKnowledgeEntry(source, entryInput, as(nikita));
    if (result.status !== "created") throw new Error(result.status);

    const [entry] = await getDb()
      .select()
      .from(knowledgeEntries)
      .where(eq(knowledgeEntries.id, result.id));
    expect(entry).toMatchObject({ ...entryInput, authorId: nikita });
    const view = await getRoomView(ROOM_IDS.retro, as(alina));
    expect(view?.retroCards.find(({ id }) => id === card.id)?.outcomes).toEqual([
      { kind: "knowledge_entry", targetId: result.id, title: entryInput.title, deleted: false },
    ]);
  });

  it("в закрытой комнате можно: сама комната не меняется", async () => {
    const { source } = await firstCard();
    await closeRoom(ROOM_IDS.retro, as(nikita));
    expect((await convertToTask(source, taskInput("После ретро"), as(maria))).status).toBe(
      "created",
    );
  });

  it("не участник и удалённая карточка — отказ", async () => {
    const { source } = await firstCard();
    expect(await convertToTask(source, taskInput("Х"), as(artem))).toEqual({ status: "forbidden" });
    await deleteRetroCard(source.id, as(nikita));
    expect(await convertToTask(source, taskInput("Х"), as(nikita))).toEqual({
      status: "not_found",
    });
  });
});

describe("seed", () => {
  it("повторный запуск убирает связь с демо-решением, а задача из приложения остаётся", async () => {
    const result = await convertToTask(DECISION, taskInput("Останется"), as(nikita));
    if (result.status !== "created") throw new Error(result.status);

    await seedDemoDataForTests(getDb(), new Date());

    expect(await getDb().select().from(roomOutcomes)).toEqual([]);
    const [task] = await getDb().select().from(tasks).where(eq(tasks.id, result.id));
    expect(task?.title).toBe("Останется");
    await getDb().delete(tasks).where(eq(tasks.id, result.id));
  });
});

describe("журнал", () => {
  it("если событие итога не записалось, задача тоже не создаётся", async () => {
    const actual = await vi.importActual<typeof auditRepository>("@/modules/audit/repository");
    const before = await snapshot();
    // Событие задачи записывается, событие связи — нет: откатиться должно всё.
    vi.mocked(auditRepository.insertAuditEvent)
      .mockImplementationOnce(actual.insertAuditEvent)
      .mockRejectedValueOnce(new Error("нет журнала"));

    await expect(convertToTask(DECISION, taskInput("Откатится"), as(nikita))).rejects.toThrow(
      "нет журнала",
    );
    expect(await snapshot()).toEqual(before);
  });
});
