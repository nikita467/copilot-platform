import type { RoomStatus } from "@/modules/rooms/types";

// Кто что может в комнате. Чистая функция: сервис зовёт её внутри транзакции,
// а экран — чтобы спрятать лишние кнопки. Решает всегда сервис.

/** vote — голосовать (участник), manage — повестка, решения, закрытие (ведущий). */
export type RoomAction = "vote" | "manage";

export type RoomAccess = "ok" | "closed" | "forbidden";

type RoomForAccess = { status: RoomStatus; facilitatorId: string };

/** Закрытая комната только для чтения — для всех, даже для ведущего. */
export function checkRoomAccess(
  room: RoomForAccess,
  participantIds: readonly string[],
  memberId: string,
  action: RoomAction,
): RoomAccess {
  if (room.status === "closed") return "closed";
  const allowed =
    action === "manage" ? room.facilitatorId === memberId : participantIds.includes(memberId);
  return allowed ? "ok" : "forbidden";
}
