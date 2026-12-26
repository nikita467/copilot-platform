"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  initialEntryFormState,
  readEntryForm,
  type EntryFormState,
} from "@/app/(app)/knowledge/form-state";
import { readTaskForm, type TaskFormState } from "@/app/(app)/tasks/task-form-state";
import { getCurrentActor } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { parseEntryForm } from "@/modules/knowledge/entry-form-schema";
import {
  convertToKnowledgeEntry,
  convertToTask,
  type OutcomeRefusal,
  type OutcomeSource,
} from "@/modules/rooms/outcome-service";
import { OUTCOME_SOURCE_KINDS, type RoomOutcomeKind } from "@/modules/rooms/types";
import { parseCreateTaskForm } from "@/modules/tasks/create-task-schema";

// Контроллер «итоги комнаты → задача или запись» (ADR 0011): проверяет вход схемой Zod
// и зовёт сервис. В базу не ходит. Комната и источник приходят через .bind из браузера,
// поэтому их тоже проверяем. Права и дубли проверяет сервис.

const e = messages.Rooms.room.errors;

const sourceSchema = z.object({
  roomId: z.uuid(),
  kind: z.enum(OUTCOME_SOURCE_KINDS),
  id: z.uuid(),
});

function parseSource(roomId: unknown, kind: unknown, id: unknown): OutcomeSource | null {
  const result = sourceSchema.safeParse({ roomId, kind, id });
  return result.success ? result.data : null;
}

function refusalMessage(refusal: OutcomeRefusal, kind: RoomOutcomeKind): string {
  if (refusal === "already_converted") {
    return kind === "task" ? e.alreadyConvertedTask : e.alreadyConvertedEntry;
  }
  const messagesByRefusal = {
    not_found: e.sourceNotFound,
    forbidden: e.onlyParticipantsConvert,
    no_decision: e.noDecision,
    role_forbidden: messages.Auth.forbidden,
  } as const;
  return messagesByRefusal[refusal];
}

/** Задача из решения или карточки. Поля проверяет та же схема, что у «Новой задачи». */
export async function convertToTaskAction(
  rawRoomId: string,
  rawKind: string,
  rawSourceId: string,
  _previous: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const values = readTaskForm(formData);
  const state: TaskFormState = { fieldErrors: {}, values, formError: null, saved: false };
  const source = parseSource(rawRoomId, rawKind, rawSourceId);
  if (source === null) return { ...state, formError: e.sourceNotFound };
  const parsed = parseCreateTaskForm(values, toLocalIsoDate(new Date()));
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };

  try {
    const result = await convertToTask(source, parsed.data, await getCurrentActor());
    if (result.status === "invalid") return { ...state, fieldErrors: result.fieldErrors };
    if (result.status !== "created") {
      return { ...state, formError: refusalMessage(result.status, "task") };
    }
  } catch (error) {
    logActionError(error);
    return { ...state, formError: messages.TaskForm.saveError };
  }
  revalidatePath(`/rooms/${source.roomId}`);
  revalidatePath("/tasks");
  return { ...state, saved: true };
}

/** Запись базы знаний из решения или карточки. Поля проверяет схема формы записи. */
export async function convertToEntryAction(
  rawRoomId: string,
  rawKind: string,
  rawSourceId: string,
  _previous: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  const state = initialEntryFormState(readEntryForm(formData));
  const source = parseSource(rawRoomId, rawKind, rawSourceId);
  if (source === null) return { ...state, formError: e.sourceNotFound };
  const parsed = parseEntryForm(state.values);
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };

  try {
    const result = await convertToKnowledgeEntry(source, parsed.data, await getCurrentActor());
    if (result.status !== "created") {
      return { ...state, formError: refusalMessage(result.status, "knowledge_entry") };
    }
    revalidatePath(`/rooms/${source.roomId}`);
    revalidatePath("/knowledge", "layout");
    return { ...state, savedId: result.id };
  } catch (error) {
    logActionError(error);
    return { ...state, formError: messages.Knowledge.form.saveError };
  }
}
