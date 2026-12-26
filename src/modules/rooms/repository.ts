import { and, asc, desc, eq, inArray, isNull, max } from "drizzle-orm";

import { getDb, type DbTransaction } from "@/lib/db/client";
import {
  roomAgendaItems,
  roomParticipants,
  rooms,
  roomVotes,
  type NewRoomAgendaItemRow,
  type NewRoomParticipantRow,
  type NewRoomRow,
  type RoomAgendaItemRow,
  type RoomRow,
  type RoomVoteRow,
} from "@/modules/rooms/schema";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

// Запросы к комнатам — только здесь. Записи с deleted_at не возвращаются.

export type RoomWithFacilitator = RoomRow & { facilitatorName: string };

const roomWithFacilitator = { room: rooms, facilitatorName: teamMembers.fullName };

/** Комнаты, новые сверху. */
export async function listRooms(): Promise<RoomWithFacilitator[]> {
  const rows = await getDb()
    .select(roomWithFacilitator)
    .from(rooms)
    .innerJoin(teamMembers, eq(rooms.facilitatorId, teamMembers.id))
    .where(isNull(rooms.deletedAt))
    .orderBy(desc(rooms.createdAt), desc(rooms.id));
  return rows.map(({ room, facilitatorName }) => ({ ...room, facilitatorName }));
}

export async function findRoom(id: string): Promise<RoomWithFacilitator | undefined> {
  const [row] = await getDb()
    .select(roomWithFacilitator)
    .from(rooms)
    .innerJoin(teamMembers, eq(rooms.facilitatorId, teamMembers.id))
    .where(and(eq(rooms.id, id), isNull(rooms.deletedAt)))
    .limit(1);
  return row && { ...row.room, facilitatorName: row.facilitatorName };
}

/**
 * Комната для изменения. update — для закрытия и действий ведущего, share — для голосов:
 * голоса друг другу не мешают, а закрытие ждёт, пока они сохранятся, и наоборот.
 */
export async function lockRoom(
  tx: DbTransaction,
  id: string,
  mode: "update" | "share",
): Promise<RoomRow | undefined> {
  const [row] = await tx
    .select()
    .from(rooms)
    .where(and(eq(rooms.id, id), isNull(rooms.deletedAt)))
    .limit(1)
    .for(mode);
  return row;
}

export type ParticipantRow = { roomId: string; memberId: string; name: string };

/** Участники комнат, в порядке добавления. */
export async function listParticipants(roomIds: string[]): Promise<ParticipantRow[]> {
  if (roomIds.length === 0) return [];
  return getDb()
    .select({
      roomId: roomParticipants.roomId,
      memberId: roomParticipants.memberId,
      name: teamMembers.fullName,
    })
    .from(roomParticipants)
    .innerJoin(teamMembers, eq(roomParticipants.memberId, teamMembers.id))
    .where(and(inArray(roomParticipants.roomId, roomIds), isNull(roomParticipants.deletedAt)))
    .orderBy(asc(roomParticipants.createdAt), asc(roomParticipants.id));
}

export async function listParticipantIds(tx: DbTransaction, roomId: string): Promise<string[]> {
  const rows = await tx
    .select({ memberId: roomParticipants.memberId })
    .from(roomParticipants)
    .where(and(eq(roomParticipants.roomId, roomId), isNull(roomParticipants.deletedAt)));
  return rows.map(({ memberId }) => memberId);
}

/** Какие из этих участников команды существуют и не удалены. */
export async function findExistingMemberIds(tx: DbTransaction, ids: string[]): Promise<string[]> {
  const rows = await tx
    .select({ id: teamMembers.id })
    .from(teamMembers)
    .where(and(inArray(teamMembers.id, ids), isNull(teamMembers.deletedAt)));
  return rows.map(({ id }) => id);
}

export async function insertRoom(tx: DbTransaction, row: NewRoomRow): Promise<RoomRow> {
  const [inserted] = await tx.insert(rooms).values(row).returning();
  return inserted;
}

export async function insertParticipants(
  tx: DbTransaction,
  rows: NewRoomParticipantRow[],
): Promise<void> {
  await tx.insert(roomParticipants).values(rows);
}

export async function markRoomClosed(tx: DbTransaction, id: string, closedAt: Date): Promise<void> {
  await tx.update(rooms).set({ status: "closed", closedAt }).where(eq(rooms.id, id));
}

/** Задача из бэклога: не удалена и в статусе «К выполнению». */
export async function findBacklogTask(tx: DbTransaction, id: string) {
  const [row] = await tx
    .select({ id: tasks.id, title: tasks.title })
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.status, "todo"), isNull(tasks.deletedAt)))
    .limit(1);
  return row;
}

export type BacklogTaskRow = { id: string; title: string };

/** Задачи бэклога, которых ещё нет в повестке этой комнаты, по алфавиту. */
export async function listBacklogTasksOutsideRoom(roomId: string): Promise<BacklogTaskRow[]> {
  return getDb()
    .select({ id: tasks.id, title: tasks.title })
    .from(tasks)
    .leftJoin(
      roomAgendaItems,
      and(
        eq(roomAgendaItems.taskId, tasks.id),
        eq(roomAgendaItems.roomId, roomId),
        isNull(roomAgendaItems.deletedAt),
      ),
    )
    .where(and(eq(tasks.status, "todo"), isNull(tasks.deletedAt), isNull(roomAgendaItems.id)))
    .orderBy(asc(tasks.title), asc(tasks.id));
}

/** Номер для нового пункта: в конец повестки. */
export async function nextAgendaPosition(tx: DbTransaction, roomId: string): Promise<number> {
  const [row] = await tx
    .select({ last: max(roomAgendaItems.position) })
    .from(roomAgendaItems)
    .where(and(eq(roomAgendaItems.roomId, roomId), isNull(roomAgendaItems.deletedAt)));
  return (row?.last ?? 0) + 1;
}

/** Добавляет пункт. undefined — эта задача уже в повестке: дубль отсекает уникальный индекс. */
export async function insertAgendaItem(
  tx: DbTransaction,
  row: NewRoomAgendaItemRow,
): Promise<RoomAgendaItemRow | undefined> {
  const [inserted] = await tx.insert(roomAgendaItems).values(row).onConflictDoNothing().returning();
  return inserted;
}

/** Пункт для изменения: строка блокируется, чтобы голоса одного человека не задвоились. */
export async function lockAgendaItem(
  tx: DbTransaction,
  id: string,
): Promise<RoomAgendaItemRow | undefined> {
  const [row] = await tx
    .select()
    .from(roomAgendaItems)
    .where(and(eq(roomAgendaItems.id, id), isNull(roomAgendaItems.deletedAt)))
    .limit(1)
    .for("update");
  return row;
}

/** В какой комнате пункт — чтобы сначала заблокировать комнату, а потом пункт. */
export async function findAgendaItemRoomId(
  tx: DbTransaction,
  id: string,
): Promise<string | undefined> {
  const [row] = await tx
    .select({ roomId: roomAgendaItems.roomId })
    .from(roomAgendaItems)
    .where(and(eq(roomAgendaItems.id, id), isNull(roomAgendaItems.deletedAt)))
    .limit(1);
  return row?.roomId;
}

export type DecisionPatch = Pick<
  RoomAgendaItemRow,
  "decision" | "decisionHours" | "decidedAt" | "decidedById"
>;

export async function updateDecision(
  tx: DbTransaction,
  id: string,
  patch: DecisionPatch,
): Promise<void> {
  await tx.update(roomAgendaItems).set(patch).where(eq(roomAgendaItems.id, id));
}

/** Повестка с названиями задач, по порядку. Пункты удалённых задач не показываем. */
export async function listAgenda(roomId: string) {
  return getDb()
    .select({
      item: roomAgendaItems,
      taskTitle: tasks.title,
      estimateHours: tasks.estimateHours,
      riceReach: tasks.riceReach,
      riceImpact: tasks.riceImpact,
      riceConfidence: tasks.riceConfidence,
      riceEffort: tasks.riceEffort,
    })
    .from(roomAgendaItems)
    .innerJoin(tasks, and(eq(roomAgendaItems.taskId, tasks.id), isNull(tasks.deletedAt)))
    .where(and(eq(roomAgendaItems.roomId, roomId), isNull(roomAgendaItems.deletedAt)))
    .orderBy(asc(roomAgendaItems.position), asc(roomAgendaItems.id));
}

export type AgendaRow = Awaited<ReturnType<typeof listAgenda>>[number];

/** Голоса за пункты, в порядке подачи. */
export async function listVotes(itemIds: string[]): Promise<RoomVoteRow[]> {
  if (itemIds.length === 0) return [];
  return getDb()
    .select()
    .from(roomVotes)
    .where(and(inArray(roomVotes.agendaItemId, itemIds), isNull(roomVotes.deletedAt)))
    .orderBy(asc(roomVotes.createdAt), asc(roomVotes.id));
}

export async function findVote(
  tx: DbTransaction,
  agendaItemId: string,
  memberId: string,
): Promise<RoomVoteRow | undefined> {
  const [row] = await tx
    .select()
    .from(roomVotes)
    .where(
      and(
        eq(roomVotes.agendaItemId, agendaItemId),
        eq(roomVotes.memberId, memberId),
        isNull(roomVotes.deletedAt),
      ),
    )
    .limit(1);
  return row;
}

export async function insertVote(
  tx: DbTransaction,
  row: Pick<RoomVoteRow, "agendaItemId" | "memberId" | "hours">,
): Promise<RoomVoteRow> {
  const [inserted] = await tx.insert(roomVotes).values(row).returning();
  return inserted;
}

export async function updateVoteHours(tx: DbTransaction, id: string, hours: number): Promise<void> {
  await tx.update(roomVotes).set({ hours }).where(eq(roomVotes.id, id));
}
