import { withTransaction, type DbTransaction } from "@/lib/db/client";
import { ROLE_FORBIDDEN, type Actor, type RoleForbidden } from "@/modules/auth/permissions";
import { checkRoomAccess, type RoomAction } from "@/modules/rooms/access";
import { listOutcomes } from "@/modules/rooms/outcome-repository";
import { groupOutcomes } from "@/modules/rooms/outcomes";
import { toRetroCardView } from "@/modules/rooms/retro-access";
import { listRetroCards } from "@/modules/rooms/retro-repository";
import {
  findAgendaItemRoomId,
  findBacklogTask,
  findExistingMemberIds,
  findRoom,
  findVote,
  insertAgendaItem,
  insertParticipants,
  insertRoom,
  insertVote,
  listAgenda,
  listBacklogTasksOutsideRoom,
  listParticipants,
  listRooms,
  listVotes,
  lockAgendaItem,
  markRoomClosed,
  nextAgendaPosition,
  updateDecision,
  updateVoteHours,
  type AgendaRow,
  type ParticipantRow,
  type RoomWithFacilitator,
} from "@/modules/rooms/repository";
import {
  enterRoom,
  recordHumanEvent,
  type Refusal,
  canEditRooms,
} from "@/modules/rooms/room-guard";
import type { RoomAgendaItemRow, RoomVoteRow } from "@/modules/rooms/schema";
import {
  hasAgenda,
  hasRetroBoard,
  isVoteHours,
  type AgendaItemView,
  type BacklogTask,
  type RoomListItem,
  type RoomMember,
  type RoomOutcomeView,
  type RoomType,
  type RoomView,
  type VoteHours,
} from "@/modules/rooms/types";
import { buildAgendaVotes } from "@/modules/rooms/votes";
import { listTeamMembers } from "@/modules/team/repository";

// Бизнес-правила комнат (ADR 0009). Каждое изменение и его событие в журнале — в одной транзакции.
// Права и «закрытая комната только для чтения» проверяются здесь, а не только скрытием кнопок.

/** Комната пункта, заблокированная по правилам, и сам пункт, тоже заблокированный. */
async function enterAgendaItem(
  tx: DbTransaction,
  itemId: string,
  memberId: string,
  action: RoomAction,
): Promise<{ item: RoomAgendaItemRow } | Refusal> {
  const roomId = await findAgendaItemRoomId(tx, itemId);
  if (!roomId) return "not_found";
  // Сначала комната, потом пункт: в одном порядке с закрытием, чтобы не было взаимной блокировки.
  const entered = await enterRoom(tx, roomId, memberId, action);
  if (typeof entered === "string") return entered;
  const item = await lockAgendaItem(tx, itemId);
  return item ? { item } : "not_found";
}

// --- Чтение ---

const toMember = ({ memberId, name }: ParticipantRow): RoomMember => ({ id: memberId, name });

function toListItem(room: RoomWithFacilitator, participants: ParticipantRow[]): RoomListItem {
  return {
    id: room.id,
    type: room.type,
    title: room.title,
    status: room.status,
    facilitator: { id: room.facilitatorId, name: room.facilitatorName },
    participants: participants.filter(({ roomId }) => roomId === room.id).map(toMember),
    createdAt: room.createdAt.toISOString(),
  };
}

/** Все комнаты, новые сверху, с участниками. */
export async function getRoomList(): Promise<RoomListItem[]> {
  const rows = await listRooms();
  const participants = await listParticipants(rows.map(({ id }) => id));
  return rows.map((room) => toListItem(room, participants));
}

/** Можно ли открыть комнату: удалённых и чужих id здесь нет. */
export async function roomExists(id: string): Promise<boolean> {
  return (await findRoom(id)) !== undefined;
}

const toVote = ({ memberId, hours }: RoomVoteRow) =>
  isVoteHours(hours) ? [{ memberId, hours }] : [];

function toAgendaItem(
  row: AgendaRow,
  votes: RoomVoteRow[],
  viewerId: string,
  roomClosed: boolean,
  outcomes: RoomOutcomeView[],
): AgendaItemView {
  const { item } = row;
  const itemVotes = votes.filter(({ agendaItemId }) => agendaItemId === item.id).flatMap(toVote);
  const rice = [row.riceReach, row.riceImpact, row.riceConfidence, row.riceEffort];
  return {
    id: item.id,
    taskId: item.taskId,
    taskTitle: row.taskTitle,
    hasEstimate: row.estimateHours !== null,
    hasRice: rice.every((value) => value !== null),
    votes: buildAgendaVotes(itemVotes, viewerId, roomClosed),
    decision:
      item.decision !== null && item.decidedAt !== null
        ? {
            text: item.decision,
            hours: item.decisionHours,
            decidedAt: item.decidedAt.toISOString(),
          }
        : null,
    outcomes,
  };
}

/**
 * Комната глазами `viewer`: чужие голоса скрыты, пока он не проголосовал сам. null — комнаты нет.
 * Флаги `can` учитывают и роль: наблюдателю ничего менять нельзя, даже если он участник.
 */
export async function getRoomView(id: string, viewer: Actor): Promise<RoomView | null> {
  const viewerId = viewer.memberId;
  const editor = canEditRooms(viewer);
  const room = await findRoom(id);
  if (!room) return null;
  const retro = hasRetroBoard(room.type);
  const [participants, agenda, cards, outcomeRows] = await Promise.all([
    listParticipants([id]),
    listAgenda(id),
    retro ? listRetroCards(id) : [],
    listOutcomes(id),
  ]);
  const votes = await listVotes(agenda.map(({ item }) => item.id));
  const outcomesOf = groupOutcomes(outcomeRows);
  const closed = room.status === "closed";
  const participantIds = participants.map(({ memberId }) => memberId);
  const can = (action: RoomAction) =>
    editor && checkRoomAccess(room, participantIds, viewerId, action) === "ok";

  return {
    ...toListItem(room, participants),
    viewerId,
    closedAt: room.closedAt?.toISOString() ?? null,
    agenda: hasAgenda(room.type)
      ? agenda.map((row) =>
          toAgendaItem(row, votes, viewerId, closed, outcomesOf("agenda_item", row.item.id)),
        )
      : [],
    retroCards: cards.map((card) =>
      toRetroCardView(card, room, participantIds, viewer, outcomesOf("retro_card", card.id)),
    ),
    can: {
      vote: can("vote") && hasAgenda(room.type),
      manage: can("manage"),
      addCards: can("vote") && retro,
      // Не через checkRoomAccess: итоги можно оформлять и в закрытой комнате (ADR 0011).
      convert: editor && participantIds.includes(viewerId),
    },
  };
}

/** Кого можно позвать в комнату: участники команды по алфавиту. */
export async function getParticipantOptions(): Promise<RoomMember[]> {
  const members = await listTeamMembers();
  return members.map(({ id, fullName }) => ({ id, name: fullName }));
}

/** Что ведущий может добавить в повестку: задачи бэклога, которых в ней ещё нет. */
export async function getBacklogOptions(roomId: string): Promise<BacklogTask[]> {
  return listBacklogTasksOutsideRoom(roomId);
}

// --- Изменения ---

export type CreateRoomInput = { type: RoomType; title: string; participantIds: string[] };
export type CreateRoomResult =
  | { status: "created"; id: string }
  | { status: "participant_not_found" }
  | { status: RoleForbidden };

/** Создаёт комнату. Ведущий — тот, кто создал; он всегда и участник. Вход уже проверен схемой. */
export async function createRoom(input: CreateRoomInput, actor: Actor): Promise<CreateRoomResult> {
  if (!canEditRooms(actor)) return { status: ROLE_FORBIDDEN };
  const { memberId } = actor;
  const participantIds = [...new Set([memberId, ...input.participantIds])];

  return withTransaction(async (tx) => {
    const existing = await findExistingMemberIds(tx, participantIds);
    if (existing.length !== participantIds.length) return { status: "participant_not_found" };

    const room = await insertRoom(tx, {
      type: input.type,
      title: input.title,
      facilitatorId: memberId,
    });
    await insertParticipants(
      tx,
      participantIds.map((id) => ({ roomId: room.id, memberId: id })),
    );
    await recordHumanEvent(tx, memberId, {
      action: "created",
      entityType: "room",
      entityId: room.id,
      before: null,
      after: {
        type: room.type,
        title: room.title,
        status: room.status,
        facilitatorId: room.facilitatorId,
        participantIds,
      },
    });
    return { status: "created", id: room.id };
  });
}

export type CloseRoomResult =
  "closed" | "not_found" | "forbidden" | "already_closed" | RoleForbidden;

/** Закрывает комнату. После этого в ней ничего нельзя менять. Закрывает только ведущий. */
export async function closeRoom(roomId: string, actor: Actor): Promise<CloseRoomResult> {
  if (!canEditRooms(actor)) return ROLE_FORBIDDEN;
  const { memberId } = actor;
  return withTransaction(async (tx) => {
    const entered = await enterRoom(tx, roomId, memberId, "manage");
    if (entered === "closed") return "already_closed";
    if (typeof entered === "string") return entered;

    const closedAt = new Date();
    await markRoomClosed(tx, roomId, closedAt);
    await recordHumanEvent(tx, memberId, {
      action: "updated",
      entityType: "room",
      entityId: roomId,
      before: { status: "open", closedAt: null },
      after: { status: "closed", closedAt: closedAt.toISOString() },
    });
    return "closed";
  });
}

export type AddAgendaItemResult =
  "added" | Refusal | RoleForbidden | "no_agenda" | "task_not_found" | "duplicate";

/** Добавляет задачу из бэклога в конец повестки. Только ведущий и только в планировании и груминге. */
export async function addAgendaItem(
  roomId: string,
  taskId: string,
  actor: Actor,
): Promise<AddAgendaItemResult> {
  if (!canEditRooms(actor)) return ROLE_FORBIDDEN;
  const { memberId } = actor;
  return withTransaction(async (tx) => {
    const entered = await enterRoom(tx, roomId, memberId, "manage");
    if (typeof entered === "string") return entered;
    if (!hasAgenda(entered.room.type)) return "no_agenda";
    if (!(await findBacklogTask(tx, taskId))) return "task_not_found";

    const position = await nextAgendaPosition(tx, roomId);
    const item = await insertAgendaItem(tx, { roomId, taskId, position });
    if (!item) return "duplicate";

    await recordHumanEvent(tx, memberId, {
      action: "created",
      entityType: "room_agenda_item",
      entityId: item.id,
      before: null,
      after: { roomId, taskId, position },
    });
    return "added";
  });
}

export type CastVoteResult = "voted" | Refusal | RoleForbidden | "no_changes";

/** Голос участника в часах. Повторный голос заменяет прежний. */
export async function castVote(
  agendaItemId: string,
  hours: VoteHours,
  actor: Actor,
): Promise<CastVoteResult> {
  if (!canEditRooms(actor)) return ROLE_FORBIDDEN;
  const { memberId } = actor;
  return withTransaction(async (tx) => {
    const entered = await enterAgendaItem(tx, agendaItemId, memberId, "vote");
    if (typeof entered === "string") return entered;

    const previous = await findVote(tx, agendaItemId, memberId);
    if (previous?.hours === hours) return "no_changes";

    if (previous) {
      await updateVoteHours(tx, previous.id, hours);
      await recordHumanEvent(tx, memberId, {
        action: "updated",
        entityType: "room_vote",
        entityId: previous.id,
        before: { hours: previous.hours },
        after: { hours },
      });
      return "voted";
    }

    const vote = await insertVote(tx, { agendaItemId, memberId, hours });
    await recordHumanEvent(tx, memberId, {
      action: "created",
      entityType: "room_vote",
      entityId: vote.id,
      before: null,
      after: { agendaItemId, memberId, hours },
    });
    return "voted";
  });
}

export type DecisionInput = { text: string; hours: number | null };
export type RecordDecisionResult = "decided" | Refusal | RoleForbidden | "no_changes";

/** Ведущий фиксирует решение по пункту. Можно поправить, пока комната открыта. */
export async function recordDecision(
  agendaItemId: string,
  input: DecisionInput,
  actor: Actor,
): Promise<RecordDecisionResult> {
  if (!canEditRooms(actor)) return ROLE_FORBIDDEN;
  const { memberId } = actor;
  return withTransaction(async (tx) => {
    const entered = await enterAgendaItem(tx, agendaItemId, memberId, "manage");
    if (typeof entered === "string") return entered;

    const { item } = entered;
    const before = { decision: item.decision, decisionHours: item.decisionHours };
    const after = { decision: input.text, decisionHours: input.hours };
    if (before.decision === after.decision && before.decisionHours === after.decisionHours) {
      return "no_changes";
    }

    await updateDecision(tx, agendaItemId, {
      ...after,
      decidedAt: new Date(),
      decidedById: memberId,
    });
    await recordHumanEvent(tx, memberId, {
      action: "updated",
      entityType: "room_agenda_item",
      entityId: agendaItemId,
      before,
      after,
    });
    return "decided";
  });
}
