import { randomUUID } from "node:crypto";

import { and, asc, eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import type { Actor } from "@/modules/auth/permissions";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import { addRetroCard, deleteRetroCard, updateRetroCard } from "@/modules/rooms/retro-service";
import {
  roomAgendaItems,
  roomOutcomes,
  roomParticipants,
  roomRetroCards,
  rooms,
  roomVotes,
} from "@/modules/rooms/schema";
import { closeRoom, getRoomView } from "@/modules/rooms/service";
import { MEMBER_IDS } from "@/seed/demo-data";
import { ROOM_IDS } from "@/seed/demo-rooms";
import { seedDemoDataForTests } from "@/seed/test-seed";
import type { AppRole } from "@/modules/users/schema";

// Доска ретро с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

// Журнал настоящий, но его можно один раз «сломать», чтобы проверить откат.
vi.mock("@/modules/audit/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof auditRepository>();
  return { ...actual, insertAuditEvent: vi.fn(actual.insertAuditEvent) };
});

loadLocalEnv();

/** В демо-ретро: Никита ведёт, Алина, Мария и Денис участвуют, Артёма нет. */
const { nikita, alina, artem, maria } = MEMBER_IDS;
/** Тесты комнат проверяют правила комнаты; роль везде «участник», кроме тестов про роль. */
const as = (memberId: string, role: AppRole = "member"): Actor => ({ memberId, role });
const RETRO = ROOM_IDS.retro;
const CARD_EVENTS = eq(auditLog.entityType, "room_retro_card");

/** База тестовая (ADR 0004): убираем все комнаты и события карточек и загружаем демо заново. */
async function reset() {
  const db = getDb();
  await db.delete(auditLog).where(inArray(auditLog.entityType, ["room", "room_retro_card"]));
  await db.delete(roomOutcomes);
  await db.delete(roomRetroCards);
  await db.delete(roomVotes);
  await db.delete(roomAgendaItems);
  await db.delete(roomParticipants);
  await db.delete(rooms);
  await seedDemoDataForTests(db, new Date());
}

const cardEvents = () =>
  getDb()
    .select({
      action: auditLog.action,
      entityId: auditLog.entityId,
      actorType: auditLog.actorType,
      actorMemberId: auditLog.actorMemberId,
      before: auditLog.before,
      after: auditLog.after,
    })
    .from(auditLog)
    .where(CARD_EVENTS)
    .orderBy(asc(auditLog.createdAt));

/** Все карточки, включая удалённые, и их события — чтобы убедиться, что отказ ничего не поменял. */
async function snapshot() {
  return {
    cards: await getDb().select().from(roomRetroCards).orderBy(asc(roomRetroCards.id)),
    events: await cardEvents(),
  };
}

const viewAs = async (memberId: string, roomId = RETRO) => {
  const view = await getRoomView(roomId, as(memberId));
  if (!view) throw new Error("комната не найдена");
  return view;
};

/** id карточки по тексту, как его видит Никита. */
const cardId = async (text: string) => {
  const card = (await viewAs(nikita)).retroCards.find((row) => row.text === text);
  if (!card) throw new Error(`нет карточки «${text}»`);
  return card.id;
};

const ALINAS = "Быстро починили оплату после жалоб из поддержки.";
const NIKITAS = "Груминг до планирования сэкономил час на самом планировании.";

beforeEach(reset);
afterAll(async () => {
  await reset();
  await closeDb();
});

describe("чтение", () => {
  it("карточки по времени, с авторами; кнопки — по правам", async () => {
    const view = await viewAs(nikita);
    expect(view.can).toEqual({ vote: false, manage: true, addCards: true, convert: true });
    expect(view.agenda).toEqual([]);
    expect(view.retroCards.map(({ column, author }) => [column, author.name])).toEqual([
      ["went_well", "Алина"],
      ["went_well", "Никита"],
      ["went_wrong", "Денис"],
      ["went_wrong", "Мария"],
      ["try_next", "Мария"],
    ]);
    // Никита ведёт: свою карточку правит, чужие только удаляет.
    expect(view.retroCards.map(({ can }) => can)).toEqual([
      { edit: false, delete: true },
      { edit: true, delete: true },
      { edit: false, delete: true },
      { edit: false, delete: true },
      { edit: false, delete: true },
    ]);
  });

  it("участник меняет только своё, не участник — ничего", async () => {
    const alinasView = await viewAs(alina);
    expect(alinasView.can.addCards).toBe(true);
    expect(alinasView.retroCards.filter(({ can }) => can.edit || can.delete)).toMatchObject([
      { text: ALINAS, can: { edit: true, delete: true } },
    ]);

    const outsider = await viewAs(artem);
    expect(outsider.can.addCards).toBe(false);
    expect(outsider.retroCards.every(({ can }) => !can.edit && !can.delete)).toBe(true);
  });

  it("у планирования карточек нет", async () => {
    const planning = await viewAs(nikita, ROOM_IDS.release);
    expect(planning.retroCards).toEqual([]);
    expect(planning.can.addCards).toBe(false);
  });
});

describe("добавление", () => {
  it("участник добавляет карточку, в журнале — событие от его имени", async () => {
    const input = { column: "try_next", text: "Показывать макеты до планирования" } as const;
    expect(await addRetroCard(RETRO, input, as(alina))).toBe("added");

    const added = (await viewAs(alina)).retroCards.at(-1);
    expect(added).toMatchObject({
      ...input,
      author: { id: alina, name: "Алина" },
      can: { edit: true, delete: true },
    });
    expect(await cardEvents()).toEqual([
      {
        action: "created",
        entityId: added?.id,
        actorType: "human",
        actorMemberId: alina,
        before: null,
        after: { roomId: RETRO, authorId: alina, ...input },
      },
    ]);
  });

  it("не участник, чужой тип комнаты, нет комнаты — отказ без изменений", async () => {
    const before = await snapshot();
    const input = { column: "went_well", text: "Тоже хочу" } as const;

    expect(await addRetroCard(RETRO, input, as(artem))).toBe("forbidden");
    expect(await addRetroCard(ROOM_IDS.release, input, as(nikita))).toBe("not_retro");
    expect(await addRetroCard(randomUUID(), input, as(nikita))).toBe("not_found");

    expect(await snapshot()).toEqual(before);
  });
});

describe("правка", () => {
  it("автор правит текст, в журнале «было» и «стало»", async () => {
    const id = await cardId(ALINAS);
    expect(await updateRetroCard(id, "Починили оплату за день", as(alina))).toBe("updated");

    expect((await viewAs(alina)).retroCards.find((card) => card.id === id)?.text).toBe(
      "Починили оплату за день",
    );
    expect(await cardEvents()).toEqual([
      {
        action: "updated",
        entityId: id,
        actorType: "human",
        actorMemberId: alina,
        before: { text: ALINAS },
        after: { text: "Починили оплату за день" },
      },
    ]);
  });

  it("тот же текст — без изменений и без события", async () => {
    const before = await snapshot();
    expect(await updateRetroCard(await cardId(ALINAS), ALINAS, as(alina))).toBe("no_changes");
    expect(await snapshot()).toEqual(before);
  });

  it("чужую карточку не правит ни участник, ни ведущий", async () => {
    const id = await cardId(ALINAS);
    const before = await snapshot();

    expect(await updateRetroCard(id, "Подменили", as(maria))).toBe("forbidden");
    expect(await updateRetroCard(id, "Подменили", as(nikita))).toBe("forbidden");
    expect(await updateRetroCard(id, "Подменили", as(artem))).toBe("forbidden");
    expect(await updateRetroCard(randomUUID(), "Подменили", as(alina))).toBe("not_found");

    expect(await snapshot()).toEqual(before);
  });
});

describe("удаление", () => {
  it("ведущий удаляет чужую карточку: пометка в базе, событие с прежним состоянием", async () => {
    const id = await cardId(ALINAS);
    expect(await deleteRetroCard(id, as(nikita))).toBe("deleted");

    expect((await viewAs(nikita)).retroCards.map(({ id: shown }) => shown)).not.toContain(id);
    // Мягкое удаление: строка осталась, у неё есть пометка.
    const [row] = await getDb().select().from(roomRetroCards).where(eq(roomRetroCards.id, id));
    expect(row?.deletedAt).not.toBeNull();
    expect(await cardEvents()).toEqual([
      {
        action: "deleted",
        entityId: id,
        actorType: "human",
        actorMemberId: nikita,
        before: { roomId: RETRO, authorId: alina, column: "went_well", text: ALINAS },
        after: null,
      },
    ]);

    // Удалённую карточку больше не изменить и не удалить повторно.
    expect(await updateRetroCard(id, "Вернулась", as(alina))).toBe("not_found");
    expect(await deleteRetroCard(id, as(alina))).toBe("not_found");
  });

  it("участник чужую карточку не удаляет", async () => {
    const before = await snapshot();
    expect(await deleteRetroCard(await cardId(NIKITAS), as(alina))).toBe("forbidden");
    expect(await deleteRetroCard(await cardId(NIKITAS), as(artem))).toBe("forbidden");
    expect(await snapshot()).toEqual(before);
  });
});

describe("закрытая комната", () => {
  it("карточки не меняются — ни автором, ни ведущим", async () => {
    const [alinas, nikitas] = [await cardId(ALINAS), await cardId(NIKITAS)];
    expect(await closeRoom(RETRO, as(nikita))).toBe("closed");
    const before = await snapshot();

    expect(await addRetroCard(RETRO, { column: "went_well", text: "Поздно" }, as(alina))).toBe(
      "closed",
    );
    expect(await updateRetroCard(alinas, "Поздно", as(alina))).toBe("closed");
    expect(await updateRetroCard(nikitas, "Поздно", as(nikita))).toBe("closed");
    expect(await deleteRetroCard(alinas, as(alina))).toBe("closed");
    expect(await deleteRetroCard(alinas, as(nikita))).toBe("closed");

    expect(await snapshot()).toEqual(before);
    const view = await viewAs(nikita);
    expect(view.can.addCards).toBe(false);
    expect(view.retroCards.every(({ can }) => !can.edit && !can.delete)).toBe(true);
  });

  it("закрытие и новая карточка одновременно: ответ совпадает с тем, что в базе", async () => {
    const [closed, added] = await Promise.all([
      closeRoom(RETRO, as(nikita)),
      addRetroCard(RETRO, { column: "try_next", text: "В последний момент" }, as(alina)),
    ]);
    // Кто первым взял блокировку комнаты, тот и прав: карточка успела или комната уже закрыта.
    expect(closed).toBe("closed");
    expect(["added", "closed"]).toContain(added);

    const late = await getDb()
      .select()
      .from(roomRetroCards)
      .where(and(eq(roomRetroCards.roomId, RETRO), eq(roomRetroCards.text, "В последний момент")));
    expect(late.length).toBe(added === "added" ? 1 : 0);
  });
});

describe("роль наблюдателя", () => {
  it("автор и участник с ролью «наблюдатель» не добавляет, не правит и не удаляет карточки", async () => {
    const viewer = as(alina, "viewer");
    const id = await cardId(ALINAS);
    const before = await snapshot();

    const input = { column: "went_well", text: "Нельзя" } as const;
    expect(await addRetroCard(RETRO, input, viewer)).toBe("role_forbidden");
    expect(await updateRetroCard(id, "Нельзя", viewer)).toBe("role_forbidden");
    expect(await deleteRetroCard(id, viewer)).toBe("role_forbidden");

    expect(await snapshot()).toEqual(before);
  });
});

describe("журнал", () => {
  it("если событие не записалось, изменение откатывается целиком", async () => {
    const id = await cardId(ALINAS);
    const changes = [
      () => addRetroCard(RETRO, { column: "went_well", text: "Не сохранится" }, as(alina)),
      () => updateRetroCard(id, "Не сохранится", as(alina)),
      () => deleteRetroCard(id, as(alina)),
    ];
    const before = await snapshot();

    for (const change of changes) {
      vi.mocked(auditRepository.insertAuditEvent).mockRejectedValueOnce(new Error("нет журнала"));
      await expect(change()).rejects.toThrow("нет журнала");
    }
    expect(await snapshot()).toEqual(before);
  });
});
