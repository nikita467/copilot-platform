"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentActor, getCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { parseCreateTaskForm } from "@/modules/tasks/create-task-schema";
import { createTask, getAssigneeOptions, type AssigneeOption } from "@/modules/tasks/service";

import { readTaskForm, type TaskFormState } from "./task-form-state";

// Контроллер формы «Новая задача»: проверяет вход схемой Zod и зовёт сервис. В базу не ходит.

/** Создаёт задачу. При ошибках возвращает их форме, при успехе переводит на список задач. */
export async function createTaskAction(
  _previous: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const values = readTaskForm(formData);
  const parsed = parseCreateTaskForm(values, toLocalIsoDate(new Date()));
  if (!parsed.success)
    return { fieldErrors: parsed.fieldErrors, values, formError: null, saved: false };

  try {
    const result = await createTask(parsed.data, await getCurrentActor());
    if ("forbidden" in result) {
      return { fieldErrors: {}, values, formError: messages.Auth.forbidden, saved: false };
    }
    if (!result.success) {
      return { fieldErrors: result.fieldErrors, values, formError: null, saved: false };
    }
  } catch (error) {
    logActionError(error);
    return { fieldErrors: {}, values, formError: messages.TaskForm.saveError, saved: false };
  }

  revalidatePath("/tasks");
  // redirect работает через исключение, поэтому стоит вне try.
  redirect("/tasks?created=1");
}

/** Список исполнителей для формы: грузится, когда форму открывают. */
export async function loadAssigneeOptionsAction(): Promise<AssigneeOption[]> {
  await getCurrentUser();
  return getAssigneeOptions();
}
