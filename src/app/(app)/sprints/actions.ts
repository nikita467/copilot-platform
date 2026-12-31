"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { fillTemplate } from "@/lib/fill-template";
import { formatDayRange } from "@/lib/format";
import { logActionError } from "@/lib/log-action-error";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import {
  addSprintTasks,
  closeSprint,
  createSprint,
  removeSprintTask,
  updateSprint,
  type SprintOverlap,
} from "@/modules/sprints/service";
import {
  parseSprintEntityId,
  parseSprintForm,
  sprintTaskIdsSchema,
} from "@/modules/sprints/sprint-form-schema";

import {
  initialSprintFormState,
  readSprintForm,
  type SprintActionState,
  type SprintFormState,
} from "./form-state";

// Контроллер раздела «Спринты»: проверяет вход схемой Zod и зовёт сервис. В базу не ходит.
// id приходят через .bind из браузера, поэтому их тоже проверяем. Права проверяет сервис.

const form = messages.Sprints.form;
const t = messages.Sprints.sprint;
const e = t.errors;

/** Отказы, общие для всех действий. */
const REFUSALS = {
  not_found: e.notFound,
  closed: e.closed,
  already_closed: e.closed,
  task_not_found: e.taskNotFound,
  role_forbidden: messages.Auth.forbidden,
} as const;

const failed = (message: string): SprintActionState => ({ message, isError: true });
const done = (message: string): SprintActionState => ({ message, isError: false });

const overlapError = ({ title, startDate, endDate }: SprintOverlap) => ({
  startDate: fillTemplate(form.errors.overlap, {
    title,
    dates: formatDayRange(startDate, endDate),
  }),
});

function refreshPages(sprintId: string): void {
  revalidatePath("/sprints");
  revalidatePath(`/sprints/${sprintId}`);
}

/** Создаёт спринт от имени текущего человека. */
export async function createSprintAction(
  _previous: SprintFormState,
  formData: FormData,
): Promise<SprintFormState> {
  const state = initialSprintFormState(readSprintForm(formData));
  const parsed = parseSprintForm(state.values);
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };

  try {
    const result = await createSprint(parsed.data, await getCurrentActor());
    if (result.status === "overlap") return { ...state, fieldErrors: overlapError(result) };
    if (result.status !== "created") return { ...state, formError: REFUSALS[result.status] };
    revalidatePath("/sprints");
    return { ...state, saved: { id: result.id } };
  } catch (error) {
    logActionError(error);
    return { ...state, formError: form.saveError };
  }
}

/** Сохраняет название, цель и даты открытого спринта. */
export async function updateSprintAction(
  rawSprintId: string,
  _previous: SprintFormState,
  formData: FormData,
): Promise<SprintFormState> {
  const state = initialSprintFormState(readSprintForm(formData));
  const id = parseSprintEntityId(rawSprintId);
  if (id === null) return { ...state, formError: e.notFound };
  const parsed = parseSprintForm(state.values);
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };

  try {
    const result = await updateSprint(id, parsed.data, await getCurrentActor());
    if (result.status === "overlap") return { ...state, fieldErrors: overlapError(result) };
    if (result.status === "no_changes") return { ...state, formError: form.noChanges };
    if (result.status !== "updated") return { ...state, formError: REFUSALS[result.status] };
  } catch (error) {
    logActionError(error);
    return { ...state, formError: form.saveError };
  }
  refreshPages(id);
  return { ...state, saved: { id } };
}

/** Закрывает спринт. Подтверждение спрашивает интерфейс. */
export async function closeSprintAction(rawSprintId: string): Promise<SprintActionState> {
  const id = parseSprintEntityId(rawSprintId);
  if (id === null) return failed(e.notFound);
  try {
    const result = await closeSprint(id, await getCurrentActor());
    if (result !== "closed") return failed(REFUSALS[result]);
  } catch (error) {
    logActionError(error);
    return failed(e.saveError);
  }
  refreshPages(id);
  return done(t.close.done);
}

/** Добавляет в спринт отмеченные задачи. */
export async function addSprintTasksAction(
  rawSprintId: string,
  _previous: SprintActionState,
  formData: FormData,
): Promise<SprintActionState> {
  const id = parseSprintEntityId(rawSprintId);
  if (id === null) return failed(e.notFound);
  const taskIds = sprintTaskIdsSchema.safeParse(formData.getAll("taskIds"));
  if (!taskIds.success) return failed(e.pickTasks);

  let count: number;
  try {
    const result = await addSprintTasks(id, taskIds.data, await getCurrentActor());
    if (result.status === "task_done") return failed(fillTemplate(e.taskDone, result));
    if (result.status === "task_planned") return failed(fillTemplate(e.taskPlanned, result));
    if (result.status !== "added") return failed(REFUSALS[result.status]);
    count = result.count;
  } catch (error) {
    logActionError(error);
    return failed(e.saveError);
  }
  refreshPages(id);
  return done(countLabel(count, t.add.added));
}

/** Убирает задачу из спринта. Сама задача остаётся как была. */
export async function removeSprintTaskAction(
  rawSprintId: string,
  _previous: SprintActionState,
  rawTaskId: string,
): Promise<SprintActionState> {
  const [id, taskId] = [parseSprintEntityId(rawSprintId), parseSprintEntityId(rawTaskId)];
  if (id === null) return failed(e.notFound);
  if (taskId === null) return failed(e.taskNotFound);
  try {
    const result = await removeSprintTask(id, taskId, await getCurrentActor());
    if (result !== "removed") return failed(REFUSALS[result]);
  } catch (error) {
    logActionError(error);
    return failed(e.saveError);
  }
  refreshPages(id);
  return done(t.tasks.removed);
}
