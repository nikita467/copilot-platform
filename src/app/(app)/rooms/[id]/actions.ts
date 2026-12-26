"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { formatHours } from "@/lib/format";
import { fillTemplate } from "@/lib/fill-template";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import {
  agendaTaskSchema,
  parseDecisionForm,
  parseRoomEntityId,
  voteSchema,
} from "@/modules/rooms/room-input-schema";
import { addAgendaItem, castVote, closeRoom, recordDecision } from "@/modules/rooms/service";

import {
  initialDecisionFormState,
  readDecisionForm,
  type DecisionFormState,
  type RoomActionState,
} from "./room-action-state";

// Контроллер страницы комнаты: проверяет вход схемой Zod и зовёт сервис. В базу не ходит.
// id комнаты и пункта приходят через .bind из браузера, поэтому их тоже проверяем.
// Права (ведущий, участник, закрытая комната) проверяет сервис.

const t = messages.Rooms.room;
const e = t.errors;

/** Отказы сервиса, общие для всех действий. «forbidden» у каждого действия свой. */
const REFUSALS = {
  not_found: e.notFound,
  closed: e.closed,
  already_closed: e.closed,
  no_agenda: e.noAgenda,
  task_not_found: e.taskNotFound,
  duplicate: e.duplicate,
  role_forbidden: messages.Auth.forbidden,
} as const;

type Refusal = keyof typeof REFUSALS | "forbidden";

const failed = (message: string): RoomActionState => ({ message, isError: true });
const done = (message: string): RoomActionState => ({ message, isError: false });

function refusalMessage(result: Refusal, forbidden: string): string {
  return result === "forbidden" ? forbidden : REFUSALS[result];
}

function refreshPages(roomId: string): void {
  revalidatePath(`/rooms/${roomId}`);
  revalidatePath("/rooms");
}

/** Ведущий закрывает комнату. Подтверждение спрашивает интерфейс. */
export async function closeRoomAction(rawRoomId: string): Promise<RoomActionState> {
  const roomId = parseRoomEntityId(rawRoomId);
  if (roomId === null) return failed(e.notFound);

  try {
    const result = await closeRoom(roomId, await getCurrentActor());
    if (result !== "closed") return failed(refusalMessage(result, e.onlyFacilitator));
  } catch (error) {
    logActionError(error);
    return failed(e.saveError);
  }
  refreshPages(roomId);
  return done(t.close.done);
}

/** Ведущий добавляет задачу из бэклога в повестку. */
export async function addAgendaItemAction(
  rawRoomId: string,
  _previous: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const roomId = parseRoomEntityId(rawRoomId);
  if (roomId === null) return failed(e.notFound);
  const parsed = agendaTaskSchema.safeParse({ taskId: formData.get("taskId") });
  if (!parsed.success) return failed(e.task);

  try {
    const result = await addAgendaItem(roomId, parsed.data.taskId, await getCurrentActor());
    if (result !== "added") return failed(refusalMessage(result, e.onlyFacilitator));
  } catch (error) {
    logActionError(error);
    return failed(e.saveError);
  }
  refreshPages(roomId);
  return done(t.agenda.add.added);
}

/** Голос участника по пункту повестки. */
export async function castVoteAction(
  rawRoomId: string,
  rawItemId: string,
  _previous: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const [roomId, itemId] = [parseRoomEntityId(rawRoomId), parseRoomEntityId(rawItemId)];
  if (roomId === null || itemId === null) return failed(e.notFound);
  const parsed = voteSchema.safeParse({ hours: formData.get("hours") });
  if (!parsed.success) return failed(e.vote);

  const { hours } = parsed.data;
  try {
    const result = await castVote(itemId, hours, await getCurrentActor());
    if (result === "no_changes") return done(t.vote.unchanged);
    if (result !== "voted") return failed(refusalMessage(result, e.onlyParticipants));
  } catch (error) {
    logActionError(error);
    return failed(e.saveError);
  }
  refreshPages(roomId);
  return done(fillTemplate(t.vote.saved, { hours: formatHours(hours) }));
}

/** Ведущий фиксирует решение по пункту. Оценку в самой задаче это не меняет (ADR 0009). */
export async function recordDecisionAction(
  rawRoomId: string,
  rawItemId: string,
  _previous: DecisionFormState,
  formData: FormData,
): Promise<DecisionFormState> {
  const state = initialDecisionFormState(readDecisionForm(formData));
  const [roomId, itemId] = [parseRoomEntityId(rawRoomId), parseRoomEntityId(rawItemId)];
  if (roomId === null || itemId === null) return { ...state, formError: e.notFound };
  const parsed = parseDecisionForm(state.values);
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };

  try {
    const result = await recordDecision(itemId, parsed.data, await getCurrentActor());
    if (result === "no_changes") return { ...state, result: "unchanged" };
    if (result !== "decided") {
      return { ...state, formError: refusalMessage(result, e.onlyFacilitator) };
    }
  } catch (error) {
    logActionError(error);
    return { ...state, formError: e.saveError };
  }
  refreshPages(roomId);
  return { ...state, result: "saved" };
}
