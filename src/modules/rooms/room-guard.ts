import type { DbTransaction } from "@/lib/db/client";
import { recordAuditEvent } from "@/modules/audit/service";
import type { AuditEventInput } from "@/modules/audit/types";
import { can, type Actor } from "@/modules/auth/permissions";
import { checkRoomAccess, type RoomAccess, type RoomAction } from "@/modules/rooms/access";
import { listParticipantIds, lockRoom } from "@/modules/rooms/repository";
import type { RoomRow } from "@/modules/rooms/schema";

// Общее начало любого изменения в комнате: блокировка, права и событие в журнале (ADR 0009).

type HumanEvent = Pick<AuditEventInput, "action" | "entityType" | "entityId" | "before" | "after">;

export const recordHumanEvent = (tx: DbTransaction, actorMemberId: string, event: HumanEvent) =>
  recordAuditEvent({ actorType: "human", actorMemberId, ...event }, tx);

/** Отказы, общие для всех изменений в комнате. */
export type Refusal = "not_found" | Exclude<RoomAccess, "ok">;

export type Allowed = { room: RoomRow; participantIds: string[] };

/** Менять что-либо в комнатах могут владелец и участник (ADR 0012). Проверяем до транзакции. */
export const canEditRooms = (actor: Actor) => can(actor.role, "rooms.edit");

/** Блокирует комнату и проверяет права. Вызывать первым делом внутри транзакции. */
export async function enterRoom(
  tx: DbTransaction,
  roomId: string,
  memberId: string,
  action: RoomAction,
): Promise<Allowed | Refusal> {
  const room = await lockRoom(tx, roomId, action === "manage" ? "update" : "share");
  if (!room) return "not_found";
  const participantIds = await listParticipantIds(tx, roomId);
  const access = checkRoomAccess(room, participantIds, memberId, action);
  return access === "ok" ? { room, participantIds } : access;
}
