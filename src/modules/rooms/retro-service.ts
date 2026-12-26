import { withTransaction, type DbTransaction } from "@/lib/db/client";
import { ROLE_FORBIDDEN, type Actor, type RoleForbidden } from "@/modules/auth/permissions";
import { checkRetroCardAccess, type RetroCardAction } from "@/modules/rooms/retro-access";
import {
  findRetroCardRoomId,
  insertRetroCard,
  lockRetroCard,
  markRetroCardDeleted,
  updateRetroCardText,
} from "@/modules/rooms/retro-repository";
import {
  canEditRooms,
  enterRoom,
  recordHumanEvent,
  type Refusal,
} from "@/modules/rooms/room-guard";
import type { RoomRetroCardRow } from "@/modules/rooms/schema";
import { hasRetroBoard, type RetroColumn } from "@/modules/rooms/types";

// Доска ретро (ADR 0010). Каждое изменение и его событие в журнале — в одной транзакции.
// Закрытая комната только для чтения: это проверяется здесь, а не только скрытием кнопок.

const ENTITY = "room_retro_card";

/** Комната карточки, заблокированная на чтение (как для голоса), и сама карточка. */
async function enterRetroCard(
  tx: DbTransaction,
  cardId: string,
  memberId: string,
  action: RetroCardAction,
): Promise<{ card: RoomRetroCardRow } | Refusal> {
  const roomId = await findRetroCardRoomId(tx, cardId);
  if (!roomId) return "not_found";
  // Сначала комната, потом карточка: в одном порядке с закрытием, чтобы не было взаимной блокировки.
  const entered = await enterRoom(tx, roomId, memberId, "vote");
  if (typeof entered === "string") return entered;
  const card = await lockRetroCard(tx, cardId);
  if (!card) return "not_found";
  const access = checkRetroCardAccess(entered.room, entered.participantIds, card, memberId, action);
  return access === "ok" ? { card } : access;
}

export type AddRetroCardInput = { column: RetroColumn; text: string };
export type AddRetroCardResult = "added" | Refusal | RoleForbidden | "not_retro";

/** Участник добавляет карточку в колонку. Вход уже проверен схемой. */
export async function addRetroCard(
  roomId: string,
  input: AddRetroCardInput,
  actor: Actor,
): Promise<AddRetroCardResult> {
  if (!canEditRooms(actor)) return ROLE_FORBIDDEN;
  const { memberId } = actor;
  return withTransaction(async (tx) => {
    const entered = await enterRoom(tx, roomId, memberId, "vote");
    if (typeof entered === "string") return entered;
    if (!hasRetroBoard(entered.room.type)) return "not_retro";

    const card = await insertRetroCard(tx, { roomId, authorId: memberId, ...input });
    await recordHumanEvent(tx, memberId, {
      action: "created",
      entityType: ENTITY,
      entityId: card.id,
      before: null,
      after: { roomId, authorId: memberId, column: card.column, text: card.text },
    });
    return "added";
  });
}

export type UpdateRetroCardResult = "updated" | Refusal | RoleForbidden | "no_changes";

/** Автор правит текст своей карточки, пока комната открыта. */
export async function updateRetroCard(
  cardId: string,
  text: string,
  actor: Actor,
): Promise<UpdateRetroCardResult> {
  if (!canEditRooms(actor)) return ROLE_FORBIDDEN;
  const { memberId } = actor;
  return withTransaction(async (tx) => {
    const entered = await enterRetroCard(tx, cardId, memberId, "edit");
    if (typeof entered === "string") return entered;
    if (entered.card.text === text) return "no_changes";

    await updateRetroCardText(tx, cardId, text);
    await recordHumanEvent(tx, memberId, {
      action: "updated",
      entityType: ENTITY,
      entityId: cardId,
      before: { text: entered.card.text },
      after: { text },
    });
    return "updated";
  });
}

export type DeleteRetroCardResult = "deleted" | Refusal | RoleForbidden;

/** Автор или ведущий убирает карточку. Удаление мягкое: в базе остаётся пометка. */
export async function deleteRetroCard(
  cardId: string,
  actor: Actor,
): Promise<DeleteRetroCardResult> {
  if (!canEditRooms(actor)) return ROLE_FORBIDDEN;
  const { memberId } = actor;
  return withTransaction(async (tx) => {
    const entered = await enterRetroCard(tx, cardId, memberId, "delete");
    if (typeof entered === "string") return entered;

    const { card } = entered;
    await markRetroCardDeleted(tx, cardId, new Date());
    await recordHumanEvent(tx, memberId, {
      action: "deleted",
      entityType: ENTITY,
      entityId: cardId,
      before: {
        roomId: card.roomId,
        authorId: card.authorId,
        column: card.column,
        text: card.text,
      },
      after: null,
    });
    return "deleted";
  });
}
