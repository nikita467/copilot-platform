import type { Actor } from "@/modules/auth/permissions";
import { canEditRooms } from "@/modules/rooms/room-guard";
import { checkRoomAccess, type RoomAccess } from "@/modules/rooms/access";
import type { RetroCardWithAuthor } from "@/modules/rooms/retro-repository";
import type { RetroCardView, RoomOutcomeView, RoomStatus } from "@/modules/rooms/types";

// Кто что может с карточкой ретро (ADR 0010). Чистая функция: сервис зовёт её внутри
// транзакции, а страница — чтобы спрятать лишние кнопки. Решает всегда сервис.

/** edit — поправить текст (только автор), delete — убрать (автор или ведущий). */
export type RetroCardAction = "edit" | "delete";

type RoomForAccess = { status: RoomStatus; facilitatorId: string };

/** Сначала общие правила комнаты (закрыта, не участник), потом — чья карточка. */
export function checkRetroCardAccess(
  room: RoomForAccess,
  participantIds: readonly string[],
  card: { authorId: string },
  memberId: string,
  action: RetroCardAction,
): RoomAccess {
  const roomAccess = checkRoomAccess(room, participantIds, memberId, "vote");
  if (roomAccess !== "ok") return roomAccess;
  const isAuthor = card.authorId === memberId;
  const allowed = action === "edit" ? isAuthor : isAuthor || room.facilitatorId === memberId;
  return allowed ? "ok" : "forbidden";
}

/** Карточка глазами `viewer`: с флагами, какие кнопки ему показать. Наблюдателю — никаких. */
export function toRetroCardView(
  card: RetroCardWithAuthor,
  room: RoomForAccess,
  participantIds: readonly string[],
  viewer: Actor,
  outcomes: RoomOutcomeView[] = [],
): RetroCardView {
  const can = (action: RetroCardAction) =>
    canEditRooms(viewer) &&
    checkRetroCardAccess(room, participantIds, card, viewer.memberId, action) === "ok";
  return {
    id: card.id,
    column: card.column,
    text: card.text,
    author: { id: card.authorId, name: card.authorName },
    createdAt: card.createdAt.toISOString(),
    can: { edit: can("edit"), delete: can("delete") },
    outcomes,
  };
}
