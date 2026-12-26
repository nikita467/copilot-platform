import { randomUUID } from "node:crypto";

import { asc, eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import type { Actor } from "@/modules/auth/permissions";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import {
  roomAgendaItems,
  roomOutcomes,
  roomParticipants,
  roomRetroCards,
  rooms,
  roomVotes,
} from "@/modules/rooms/schema";
import {
  addAgendaItem,
  castVote,
  closeRoom,
  createRoom,
  getBacklogOptions,
  getRoomList,
  getRoomView,
  recordDecision,
} from "@/modules/rooms/service";
import type { VoteHours } from "@/modules/rooms/types";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { AGENDA_IDS, ROOM_IDS } from "@/seed/demo-rooms";
import { seedDemoDataForTests } from "@/seed/test-seed";
import type { AppRole } from "@/modules/users/schema";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

// Журнал настоящий, но его можно один раз «сломать», чтобы проверить откат.
vi.mock("@/modules/audit/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof auditRepository>();
  return { ...actual, insertAuditEvent: vi.fn(actual.insertAuditEvent) };
});

loadLocalEnv();

const { nikita, alina, artem, maria } = MEMBER_IDS;
/** Тесты комнат проверяют правила комнаты; роль везде «участник», кроме тестов про роль. */
const as = (memberId: string, role: AppRole = "member"): Actor => ({ memberId, role });
const ROOM = ROOM_IDS.release;
const ROOM_EVENTS = inArray(auditLog.entityType, [
  "room",
  "room_agenda_item",
  "room_vote",
  "room_retro_card",
]);
/** «Новый онбординг», «Тёмная тема», «Опрос пользователей» уже в повестке; эта — ещё нет. */
const BACKLOG_TASK = demoTaskId(6);
/** «Упростить экран оплаты» в работе, а не в бэклоге. */
const TASK_IN_PROGRESS = demoTaskId(1);

/** База тестовая (ADR 0004): убираем все комнаты и их события и загружаем демо заново. */
async function reset() {
  const db = getDb();
  await db.delete(auditLog).where(ROOM_EVENTS);
  await db.delete(roomOutcomes);
  await db.delete(roomVotes);
  await db.delete(roomAgendaItems);
  await db.delete(roomRetroCards);
  await db.delete(roomParticipants);
  await db.delete(rooms);
  await seedDemoDataForTests(db, new Date());
}

const events = () =>
  getDb()
    .select({
      action: auditLog.action,
      entityType: auditLog.entityType,
      entityId: auditLog.entityId,
      actorType: auditLog.actorType,
      actorMemberId: auditLog.actorMemberId,
      before: auditLog.before,
      after: auditLog.after,
    })
    .from(auditLog)
    .where(ROOM_EVENTS)
    .orderBy(asc(auditLog.createdAt));

/** Всё, что хранится о комнатах, — чтобы убедиться, что отказ ничего не поменял. */
async function snapshot() {
  const db = getDb();
  return {
    rooms: await db.select().from(rooms).orderBy(asc(rooms.id)),
    participants: await db.select().from(roomParticipants).orderBy(asc(roomParticipants.id)),
    agenda: await db.select().from(roomAgendaItems).orderBy(asc(roomAgendaItems.id)),
    votes: await db.select().from(roomVotes).orderBy(asc(roomVotes.id)),
    events: await events(),
  };
}

const viewAs = async (memberId: string, roomId = ROOM) => {
  const view = await getRoomView(roomId, as(memberId));
  if (!view) throw new Error("комната не найдена");
  return view;
};

beforeEach(reset);
afterAll(async () => {
  await reset();
  await closeDb();
});

describe("чтение", () => {
  it("список: демо-комнаты с ведущим и участниками, новые сверху", async () => {
    expect(await getRoomList()).toMatchObject([
      {
        id: ROOM,
        type: "planning",
        title: "Планирование релиза 2.0",
        status: "open",
        facilitator: { id: nikita, name: "Никита" },
        participants: [{ name: "Никита" }, { name: "Алина" }, { name: "Артём" }, { name: "Денис" }],
      },
      {
        id: ROOM_IDS.retro,
        type: "retro",
        title: "Ретро спринта 24",
        facilitator: { id: nikita, name: "Никита" },
      },
    ]);
  });

  it("повестка по порядку: итог, решение и скрытые голоса", async () => {
    const view = await viewAs(nikita);
    expect(view.can).toEqual({ vote: true, manage: true, addCards: false, convert: true });
    const [onboarding, darkTheme, survey] = view.agenda;

    expect(onboarding).toMatchObject({
      taskTitle: "Новый онбординг",
      hasEstimate: true,
      hasRice: true,
      votes: { myVote: 8, summary: { count: 4, average: 10, min: 8, max: 16, spread: 8 } },
      decision: { hours: 10 },
    });
    // Никита ещё не голосовал за тёмную тему: видно, кто проголосовал, но не итог.
    expect(darkTheme.votes).toEqual({
      voterIds: [alina, artem],
      myVote: null,
      summary: null,
      revealed: [],
    });
    expect(survey).toMatchObject({ votes: { voterIds: [], summary: null }, decision: null });
  });

  it("кто голосовал, видит итог; не участник видит комнату, но не голосует", async () => {
    expect((await viewAs(alina)).agenda[1].votes.summary).toMatchObject({ average: 20 });
    expect((await viewAs(alina)).can).toEqual({
      vote: true,
      manage: false,
      addCards: false,
      convert: true,
    });
    expect((await viewAs(maria)).can).toEqual({
      vote: false,
      manage: false,
      addCards: false,
      convert: false,
    });
  });

  it("несуществующей комнаты нет", async () => {
    expect(await getRoomView(randomUUID(), as(nikita))).toBeNull();
  });
});

describe("создание", () => {
  it("создатель — ведущий и участник, повторы участников убираются", async () => {
    const result = await createRoom(
      { type: "retro", title: "Ретро 24", participantIds: [alina, nikita, alina] },
      as(nikita),
    );
    if (result.status !== "created") throw new Error(result.status);

    const view = await viewAs(nikita, result.id);
    expect(view).toMatchObject({ type: "retro", status: "open", closedAt: null, agenda: [] });
    expect(view.participants.map(({ id }) => id).sort()).toEqual([alina, nikita].sort());
    // В ретро нет повестки: голосовать не за что.
    expect(view.can).toEqual({ vote: false, manage: true, addCards: true, convert: true });
  });

  it("неизвестный участник — комната не создаётся и журнал не пишется", async () => {
    const before = await snapshot();
    expect(
      await createRoom(
        { type: "planning", title: "Х", participantIds: [randomUUID()] },
        as(nikita),
      ),
    ).toEqual({ status: "participant_not_found" });
    expect(await snapshot()).toEqual(before);
  });
});

describe("голосование", () => {
  it("голос и замена голоса", async () => {
    expect(await castVote(AGENDA_IDS.survey, 4, as(maria))).toBe("forbidden");
    expect(await castVote(AGENDA_IDS.survey, 4, as(alina))).toBe("voted");
    expect(await castVote(AGENDA_IDS.survey, 4, as(alina))).toBe("no_changes");
    expect(await castVote(AGENDA_IDS.survey, 8, as(alina))).toBe("voted");

    const { votes } = (await viewAs(alina)).agenda[2];
    expect(votes).toMatchObject({ myVote: 8, voterIds: [alina], summary: { count: 1 } });
  });

  it("часы вне шкалы не сохраняет база", async () => {
    await expect(castVote(AGENDA_IDS.survey, 3 as VoteHours, as(alina))).rejects.toThrow();
  });

  it("за несуществующий пункт голосовать нельзя", async () => {
    expect(await castVote(randomUUID(), 4, as(alina))).toBe("not_found");
  });
});

describe("повестка и решение", () => {
  it("ведущий добавляет задачу из бэклога в конец повестки", async () => {
    expect(await addAgendaItem(ROOM, BACKLOG_TASK, as(nikita))).toBe("added");
    const { agenda } = await viewAs(nikita);
    expect(agenda.map(({ taskTitle }) => taskTitle)).toEqual([
      "Новый онбординг",
      "Тёмная тема",
      "Опрос пользователей",
      "Баг с историей переводов",
    ]);
  });

  it("варианты для повестки: только бэклог и только то, чего в ней ещё нет", async () => {
    const ids = async () => (await getBacklogOptions(ROOM)).map(({ id }) => id);
    const before = await ids();
    expect(before).toContain(BACKLOG_TASK);
    for (const taken of [demoTaskId(3), demoTaskId(5), demoTaskId(7), TASK_IN_PROGRESS]) {
      expect(before).not.toContain(taken);
    }

    await addAgendaItem(ROOM, BACKLOG_TASK, as(nikita));
    expect(await ids()).not.toContain(BACKLOG_TASK);
  });

  it("отказы: не ведущий, дубль, задача не из бэклога, комната без повестки", async () => {
    expect(await addAgendaItem(ROOM, BACKLOG_TASK, as(alina))).toBe("forbidden");
    expect(await addAgendaItem(ROOM, demoTaskId(3), as(nikita))).toBe("duplicate");
    expect(await addAgendaItem(ROOM, TASK_IN_PROGRESS, as(nikita))).toBe("task_not_found");
    expect(await addAgendaItem(ROOM, randomUUID(), as(nikita))).toBe("task_not_found");
    expect(await addAgendaItem(randomUUID(), BACKLOG_TASK, as(nikita))).toBe("not_found");

    const retro = await createRoom(
      { type: "retro", title: "Ретро", participantIds: [] },
      as(nikita),
    );
    if (retro.status !== "created") throw new Error(retro.status);
    expect(await addAgendaItem(retro.id, BACKLOG_TASK, as(nikita))).toBe("no_agenda");
  });

  it("решение фиксирует только ведущий; повтор без изменений ничего не пишет", async () => {
    const input = { text: "Тёмную тему переносим в 2.1", hours: null };
    expect(await recordDecision(AGENDA_IDS.darkTheme, input, as(alina))).toBe("forbidden");
    expect(await recordDecision(AGENDA_IDS.darkTheme, input, as(nikita))).toBe("decided");
    expect(await recordDecision(AGENDA_IDS.darkTheme, input, as(nikita))).toBe("no_changes");

    const { decision } = (await viewAs(alina)).agenda[1];
    expect(decision).toMatchObject({ text: "Тёмную тему переносим в 2.1", hours: null });
  });
});

describe("закрытие комнаты", () => {
  it("закрывает только ведущий, и только один раз", async () => {
    expect(await closeRoom(ROOM, as(alina))).toBe("forbidden");
    expect(await closeRoom(ROOM, as(nikita))).toBe("closed");
    expect(await closeRoom(ROOM, as(nikita))).toBe("already_closed");
    expect(await closeRoom(randomUUID(), as(nikita))).toBe("not_found");

    const view = await viewAs(nikita);
    expect(view.status).toBe("closed");
    expect(view.closedAt).not.toBeNull();
    // Итоги оформлять можно и в закрытой комнате (ADR 0011).
    expect(view.can).toEqual({ vote: false, manage: false, addCards: false, convert: true });
  });

  it("в закрытой комнате ничего нельзя менять — даже ведущему", async () => {
    await closeRoom(ROOM, as(nikita));
    const before = await snapshot();

    expect(await castVote(AGENDA_IDS.survey, 4, as(alina))).toBe("closed");
    expect(await castVote(AGENDA_IDS.onboarding, 40, as(nikita))).toBe("closed");
    expect(await addAgendaItem(ROOM, BACKLOG_TASK, as(nikita))).toBe("closed");
    expect(await recordDecision(AGENDA_IDS.survey, { text: "Поздно", hours: 2 }, as(nikita))).toBe(
      "closed",
    );

    expect(await snapshot()).toEqual(before);
  });

  it("после закрытия итог видят все, даже кто не голосовал", async () => {
    await closeRoom(ROOM, as(nikita));
    expect((await viewAs(nikita)).agenda[1].votes.summary).toMatchObject({ average: 20 });
    expect((await viewAs(maria)).agenda[0].votes.summary).toMatchObject({ average: 10 });
  });
});

describe("роль наблюдателя", () => {
  // Никита — ведущий и участник этой комнаты. С ролью «наблюдатель» правила комнаты не помогают.
  const viewer = as(nikita, "viewer");

  it("ничего не меняет: отказ по роли, база и журнал прежние", async () => {
    const before = await snapshot();
    const room = { type: "planning" as const, title: "Х", participantIds: [] };

    expect(await createRoom(room, viewer)).toEqual({ status: "role_forbidden" });
    expect(await addAgendaItem(ROOM, BACKLOG_TASK, viewer)).toBe("role_forbidden");
    expect(await castVote(AGENDA_IDS.survey, 4, viewer)).toBe("role_forbidden");
    const decision = { text: "Берём", hours: 8 };
    expect(await recordDecision(AGENDA_IDS.darkTheme, decision, viewer)).toBe("role_forbidden");
    expect(await closeRoom(ROOM, viewer)).toBe("role_forbidden");

    expect(await snapshot()).toEqual(before);
  });

  it("видит комнату и голоса как раньше, но кнопок изменений у него нет", async () => {
    const view = await getRoomView(ROOM, viewer);
    expect(view?.agenda).toEqual((await viewAs(nikita)).agenda);
    expect(view?.can).toEqual({ vote: false, manage: false, addCards: false, convert: false });
  });
});

describe("журнал", () => {
  it("каждое действие — одно событие от имени человека, с «до» и «после»", async () => {
    const created = await createRoom(
      { type: "planning", title: "Планирование 25", participantIds: [alina] },
      as(nikita),
    );
    if (created.status !== "created") throw new Error(created.status);
    await addAgendaItem(created.id, BACKLOG_TASK, as(nikita));
    const [item] = (await viewAs(nikita, created.id)).agenda;
    await castVote(item.id, 4, as(alina));
    await castVote(item.id, 8, as(alina));
    await recordDecision(item.id, { text: "Делаем", hours: 6 }, as(nikita));
    await closeRoom(created.id, as(nikita));

    const voteId = (
      await getDb().select().from(roomVotes).where(eq(roomVotes.memberId, alina))
    ).find(({ agendaItemId }) => agendaItemId === item.id)?.id;
    const human = (memberId: string) => ({ actorType: "human", actorMemberId: memberId });

    expect(await events()).toEqual([
      {
        ...human(nikita),
        action: "created",
        entityType: "room",
        entityId: created.id,
        before: null,
        after: {
          type: "planning",
          title: "Планирование 25",
          status: "open",
          facilitatorId: nikita,
          participantIds: [nikita, alina],
        },
      },
      {
        ...human(nikita),
        action: "created",
        entityType: "room_agenda_item",
        entityId: item.id,
        before: null,
        after: { roomId: created.id, taskId: BACKLOG_TASK, position: 1 },
      },
      {
        ...human(alina),
        action: "created",
        entityType: "room_vote",
        entityId: voteId,
        before: null,
        after: { agendaItemId: item.id, memberId: alina, hours: 4 },
      },
      {
        ...human(alina),
        action: "updated",
        entityType: "room_vote",
        entityId: voteId,
        before: { hours: 4 },
        after: { hours: 8 },
      },
      {
        ...human(nikita),
        action: "updated",
        entityType: "room_agenda_item",
        entityId: item.id,
        before: { decision: null, decisionHours: null },
        after: { decision: "Делаем", decisionHours: 6 },
      },
      {
        ...human(nikita),
        action: "updated",
        entityType: "room",
        entityId: created.id,
        before: { status: "open", closedAt: null },
        after: { status: "closed", closedAt: expect.any(String) },
      },
    ]);
  });

  it("если журнал не записался, изменение тоже не сохраняется", async () => {
    const before = await snapshot();
    const changes = [
      () => createRoom({ type: "grooming", title: "Груминг", participantIds: [] }, as(nikita)),
      () => addAgendaItem(ROOM, BACKLOG_TASK, as(nikita)),
      () => castVote(AGENDA_IDS.survey, 4, as(alina)),
      () => recordDecision(AGENDA_IDS.survey, { text: "Делаем", hours: null }, as(nikita)),
      () => closeRoom(ROOM, as(nikita)),
    ];
    for (const change of changes) {
      vi.mocked(auditRepository.insertAuditEvent).mockRejectedValueOnce(new Error("нет журнала"));
      await expect(change()).rejects.toThrow("нет журнала");
    }
    expect(await snapshot()).toEqual(before);
  });
});

describe("seed", () => {
  it("повторный запуск не мешает комнатам из приложения с демо-задачами в повестке", async () => {
    const created = await createRoom(
      { type: "grooming", title: "Груминг из приложения", participantIds: [alina] },
      as(nikita),
    );
    if (created.status !== "created") throw new Error(created.status);
    await addAgendaItem(created.id, BACKLOG_TASK, as(nikita));
    await castVote((await viewAs(alina, created.id)).agenda[0].id, 4, as(alina));

    await seedDemoDataForTests(getDb(), new Date());

    const titles = (await getRoomList()).map(({ title }) => title);
    expect(titles.sort()).toEqual([
      "Груминг из приложения",
      "Планирование релиза 2.0",
      "Ретро спринта 24",
    ]);
    // Демо-задачу заменили, поэтому пункт с ней убран, а сама комната осталась.
    expect((await viewAs(nikita, created.id)).agenda).toEqual([]);
  });
});
