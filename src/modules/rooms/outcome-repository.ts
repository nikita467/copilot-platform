import { and, asc, eq, gte, isNull } from "drizzle-orm";

import { getDb, type DbTransaction } from "@/lib/db/client";
import { knowledgeEntries } from "@/modules/knowledge/schema";
import {
  roomAgendaItems,
  roomOutcomes,
  rooms,
  type NewRoomOutcomeRow,
  type RoomOutcomeRow,
} from "@/modules/rooms/schema";
import type { OutcomeSourceKind, RoomOutcomeKind } from "@/modules/rooms/types";
import { tasks } from "@/modules/tasks/schema";

// Запросы к итогам комнат (ADR 0011) — только здесь.

export type OutcomeWithTarget = {
  outcome: RoomOutcomeRow;
  taskTitle: string | null;
  taskDeletedAt: Date | null;
  entryTitle: string | null;
  entryDeletedAt: Date | null;
};

const outcomeWithTarget = {
  outcome: roomOutcomes,
  taskTitle: tasks.title,
  taskDeletedAt: tasks.deletedAt,
  entryTitle: knowledgeEntries.title,
  entryDeletedAt: knowledgeEntries.deletedAt,
};

const roomBrief = { id: rooms.id, title: rooms.title, type: rooms.type };

/** Итоги комнаты по времени, с названиями задач и записей. Удалённые цели тоже: их помечаем. */
export async function listOutcomes(roomId: string): Promise<OutcomeWithTarget[]> {
  return getDb()
    .select(outcomeWithTarget)
    .from(roomOutcomes)
    .leftJoin(tasks, eq(roomOutcomes.taskId, tasks.id))
    .leftJoin(knowledgeEntries, eq(roomOutcomes.knowledgeEntryId, knowledgeEntries.id))
    .where(and(eq(roomOutcomes.roomId, roomId), isNull(roomOutcomes.deletedAt)))
    .orderBy(asc(roomOutcomes.createdAt), asc(roomOutcomes.id));
}

/** Итоги всех комнат начиная с `since` (включительно), по времени. Удалённых комнат нет. */
export async function listOutcomesSince(since: Date) {
  return getDb()
    .select({ ...outcomeWithTarget, room: roomBrief })
    .from(roomOutcomes)
    .innerJoin(rooms, and(eq(roomOutcomes.roomId, rooms.id), isNull(rooms.deletedAt)))
    .leftJoin(tasks, eq(roomOutcomes.taskId, tasks.id))
    .leftJoin(knowledgeEntries, eq(roomOutcomes.knowledgeEntryId, knowledgeEntries.id))
    .where(and(gte(roomOutcomes.createdAt, since), isNull(roomOutcomes.deletedAt)))
    .orderBy(asc(roomOutcomes.createdAt), asc(roomOutcomes.id));
}

/** Решения по повестке начиная с `since` (включительно). Удалённых комнат, пунктов и задач нет. */
export async function listDecisionsSince(since: Date) {
  return getDb()
    .select({
      room: roomBrief,
      taskId: tasks.id,
      taskTitle: tasks.title,
      text: roomAgendaItems.decision,
      hours: roomAgendaItems.decisionHours,
    })
    .from(roomAgendaItems)
    .innerJoin(rooms, and(eq(roomAgendaItems.roomId, rooms.id), isNull(rooms.deletedAt)))
    .innerJoin(tasks, and(eq(roomAgendaItems.taskId, tasks.id), isNull(tasks.deletedAt)))
    .where(and(gte(roomAgendaItems.decidedAt, since), isNull(roomAgendaItems.deletedAt)))
    .orderBy(asc(roomAgendaItems.position), asc(roomAgendaItems.id));
}

const sourceColumn = (kind: OutcomeSourceKind) =>
  kind === "agenda_item" ? roomOutcomes.agendaItemId : roomOutcomes.retroCardId;

/** Итог этого вида из этого источника, если он уже есть. */
export async function findOutcome(
  tx: DbTransaction,
  source: { kind: OutcomeSourceKind; id: string },
  kind: RoomOutcomeKind,
): Promise<RoomOutcomeRow | undefined> {
  const [row] = await tx
    .select()
    .from(roomOutcomes)
    .where(
      and(
        eq(sourceColumn(source.kind), source.id),
        eq(roomOutcomes.kind, kind),
        isNull(roomOutcomes.deletedAt),
      ),
    )
    .limit(1);
  return row;
}

export async function insertOutcome(
  tx: DbTransaction,
  row: NewRoomOutcomeRow,
): Promise<RoomOutcomeRow> {
  const [inserted] = await tx.insert(roomOutcomes).values(row).returning();
  return inserted;
}
