import { withTransaction, type DbTransaction } from "@/lib/db/client";
import { can, ROLE_FORBIDDEN, type Actor, type RoleForbidden } from "@/modules/auth/permissions";
import type { EntryInput } from "@/modules/knowledge/entry-form-schema";
import { createKnowledgeEntryInTransaction } from "@/modules/knowledge/service";
import { findOutcome, insertOutcome } from "@/modules/rooms/outcome-repository";
import { listParticipantIds, lockAgendaItem, lockRoom } from "@/modules/rooms/repository";
import { lockRetroCard } from "@/modules/rooms/retro-repository";
import { canEditRooms, recordHumanEvent } from "@/modules/rooms/room-guard";
import type { OutcomeSourceKind, RoomOutcomeKind } from "@/modules/rooms/types";
import type { CreateTaskInput, FieldErrors } from "@/modules/tasks/create-task-schema";
import { createTaskInTransaction } from "@/modules/tasks/service";

// Итоги комнаты → задача или запись базы знаний (ADR 0011).
// Создаёт только человек: он заполнил форму и нажал «Создать». Ассистент и агенты сюда не ходят.
// Задача или запись, связь с источником и все события журнала — в одной транзакции.
// Оценку задачи из повестки и саму задачу это не меняет: создаётся новая запись.

export type OutcomeSource = { roomId: string; kind: OutcomeSourceKind; id: string };

/**
 * not_found — нет комнаты или источника; forbidden — не участник; no_decision — решения ещё нет;
 * role_forbidden — роль не даёт менять комнаты или создавать задачи и записи.
 */
export type OutcomeRefusal =
  "not_found" | "forbidden" | "no_decision" | "already_converted" | RoleForbidden;

/**
 * Блокирует комнату (общей блокировкой, как голос) и источник, проверяет права и дубль.
 * Закрытая комната подходит: итоги разбирают и после встречи, а сама комната не меняется.
 */
async function enterSource(
  tx: DbTransaction,
  source: OutcomeSource,
  kind: RoomOutcomeKind,
  memberId: string,
): Promise<OutcomeRefusal | null> {
  const room = await lockRoom(tx, source.roomId, "share");
  if (!room) return "not_found";
  const participantIds = await listParticipantIds(tx, room.id);
  if (!participantIds.includes(memberId)) return "forbidden";

  if (source.kind === "agenda_item") {
    const item = await lockAgendaItem(tx, source.id);
    if (!item || item.roomId !== room.id) return "not_found";
    if (item.decision === null) return "no_decision";
  } else {
    const card = await lockRetroCard(tx, source.id);
    if (!card || card.roomId !== room.id) return "not_found";
  }
  // Источник заблокирован: второй такой же запрос дождётся нас и увидит готовый итог.
  return (await findOutcome(tx, source, kind)) ? "already_converted" : null;
}

async function saveOutcome(
  tx: DbTransaction,
  source: OutcomeSource,
  kind: RoomOutcomeKind,
  targetId: string,
  memberId: string,
): Promise<void> {
  const fields = {
    roomId: source.roomId,
    agendaItemId: source.kind === "agenda_item" ? source.id : null,
    retroCardId: source.kind === "retro_card" ? source.id : null,
    kind,
    taskId: kind === "task" ? targetId : null,
    knowledgeEntryId: kind === "knowledge_entry" ? targetId : null,
  };
  const outcome = await insertOutcome(tx, { ...fields, createdById: memberId });
  await recordHumanEvent(tx, memberId, {
    action: "created",
    entityType: "room_outcome",
    entityId: outcome.id,
    before: null,
    after: fields,
  });
}

export type ConvertToTaskResult =
  | { status: "created"; id: string }
  | { status: "invalid"; fieldErrors: FieldErrors }
  | { status: OutcomeRefusal };

/** Задача из решения или карточки. Поля задачи человек проверил в форме, вход проверен схемой. */
export async function convertToTask(
  source: OutcomeSource,
  input: CreateTaskInput,
  actor: Actor,
): Promise<ConvertToTaskResult> {
  // Создаётся задача, поэтому нужны оба права: на комнаты и на задачи.
  if (!canEditRooms(actor) || !can(actor.role, "tasks.edit")) return { status: ROLE_FORBIDDEN };
  const { memberId } = actor;
  return withTransaction(async (tx) => {
    const refusal = await enterSource(tx, source, "task", memberId);
    if (refusal) return { status: refusal };

    const created = await createTaskInTransaction(tx, input, memberId);
    if (!created.success) return { status: "invalid", fieldErrors: created.fieldErrors };
    await saveOutcome(tx, source, "task", created.task.id, memberId);
    return { status: "created", id: created.task.id };
  });
}

export type ConvertToEntryResult = { status: "created"; id: string } | { status: OutcomeRefusal };

/** Запись базы знаний из решения или карточки. Вход проверен схемой. */
export async function convertToKnowledgeEntry(
  source: OutcomeSource,
  input: EntryInput,
  actor: Actor,
): Promise<ConvertToEntryResult> {
  if (!canEditRooms(actor) || !can(actor.role, "knowledge.edit")) {
    return { status: ROLE_FORBIDDEN };
  }
  const { memberId } = actor;
  return withTransaction(async (tx) => {
    const refusal = await enterSource(tx, source, "knowledge_entry", memberId);
    if (refusal) return { status: refusal };

    const { id } = await createKnowledgeEntryInTransaction(tx, input, memberId);
    await saveOutcome(tx, source, "knowledge_entry", id, memberId);
    return { status: "created", id };
  });
}
