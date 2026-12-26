"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { parseCreateTaskForm, statusChangeSchema } from "@/modules/tasks/create-task-schema";
import {
  changeTaskStatus,
  getTaskDueDate,
  updateTask,
  type UpdateTaskResult,
} from "@/modules/tasks/service";

import { readTaskForm, type TaskFormState } from "../task-form-state";

import type { StatusChangeState } from "./status-change-state";
import { parseTaskId } from "./task-id";

// Контроллер карточки задачи: проверяет вход схемой Zod и зовёт сервис. В базу не ходит.
// taskId приходит через .bind из браузера, поэтому его тоже проверяем, как любой вход.

const t = messages.TaskCard.edit;

function refreshPages(id: string): void {
  revalidatePath(`/tasks/${id}`);
  revalidatePath("/tasks");
}

/** Текст ошибки для формы, если сервис отказал не из-за конкретного поля. */
function failureMessage(result: Exclude<UpdateTaskResult, { success: true }>): string | null {
  if ("forbidden" in result) return messages.Auth.forbidden;
  if ("notFound" in result) return t.notFound;
  if ("formError" in result) return result.formError;
  return null;
}

/** Сохраняет форму редактирования. */
export async function updateTaskAction(
  taskId: string,
  _previous: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const values = readTaskForm(formData);
  const fail = (patch: Partial<TaskFormState>): TaskFormState => ({
    fieldErrors: {},
    values,
    formError: null,
    saved: false,
    ...patch,
  });

  const id = parseTaskId(taskId);
  const currentDueDate = id === null ? undefined : await getTaskDueDate(id);
  if (id === null || currentDueDate === undefined) return fail({ formError: t.notFound });

  const parsed = parseCreateTaskForm(values, toLocalIsoDate(new Date()), { currentDueDate });
  if (!parsed.success) return fail({ fieldErrors: parsed.fieldErrors });

  try {
    const result = await updateTask(id, parsed.data, await getCurrentActor());
    if (!result.success) {
      return fail({
        fieldErrors: "fieldErrors" in result ? result.fieldErrors : {},
        formError: failureMessage(result),
      });
    }
  } catch (error) {
    logActionError(error);
    return fail({ formError: messages.TaskForm.saveError });
  }

  refreshPages(id);
  return { fieldErrors: {}, values, formError: null, saved: true };
}

/** Быстрая смена статуса кнопками на карточке. */
export async function changeTaskStatusAction(
  taskId: string,
  _previous: StatusChangeState,
  formData: FormData,
): Promise<StatusChangeState> {
  const id = parseTaskId(taskId);
  const parsed = statusChangeSchema.safeParse({ status: formData.get("status") });
  if (id === null) return { message: t.notFound, isError: true };
  if (!parsed.success) return { message: messages.TaskForm.errors.status, isError: true };

  try {
    const result = await changeTaskStatus(id, parsed.data.status, await getCurrentActor());
    if (!result.success) {
      const message = failureMessage(result) ?? messages.TaskForm.saveError;
      return { message, isError: true };
    }
  } catch (error) {
    logActionError(error);
    return { message: messages.TaskForm.saveError, isError: true };
  }

  refreshPages(id);
  return { message: t.statusChanged, isError: false };
}
