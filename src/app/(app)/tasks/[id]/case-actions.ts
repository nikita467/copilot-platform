"use server";

import { revalidatePath } from "next/cache";

import {
  initialEntryFormState,
  readEntryForm,
  type EntryFormState,
} from "@/app/(app)/knowledge/form-state";
import { getCurrentActor } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { parseEntryForm } from "@/modules/knowledge/entry-form-schema";
import { createTaskCase } from "@/modules/knowledge/task-case-service";
import { CASE_TYPE } from "@/modules/knowledge/types";

import { parseTaskId } from "./task-id";

// Контроллер «Сделать разбор» на странице задачи: проверяет вход и зовёт сервис. В базу не ходит.

const e = messages.TaskCard.case.errors;
const form = messages.Knowledge.form;

const REFUSALS = {
  exists: e.exists,
  not_done: e.notDone,
  not_found: e.notFound,
  forbidden: messages.Auth.forbidden,
};

export async function createTaskCaseAction(
  rawTaskId: string,
  _previous: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  const state = initialEntryFormState(readEntryForm(formData));
  const taskId = parseTaskId(rawTaskId);
  if (taskId === null) return { ...state, formError: e.notFound };
  const parsed = parseEntryForm(state.values);
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };
  if (parsed.data.type !== CASE_TYPE) return { ...state, fieldErrors: { type: form.errors.type } };

  try {
    const result = await createTaskCase(taskId, parsed.data, await getCurrentActor());
    if (result.status !== "created") return { ...state, formError: REFUSALS[result.status] };
    revalidatePath(`/tasks/${taskId}`);
    revalidatePath("/knowledge", "layout");
    return { ...state, savedId: result.id };
  } catch (error) {
    logActionError(error);
    return { ...state, formError: form.saveError };
  }
}
