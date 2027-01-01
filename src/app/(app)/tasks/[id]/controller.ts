import { io } from "next/cache";
import { notFound } from "next/navigation";
import { cache } from "react";

import { getCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import type { TaskCaseView } from "@/modules/knowledge/task-case";
import { getTaskCases } from "@/modules/knowledge/task-case-service";
import { getTaskSprint } from "@/modules/sprints/service";
import type { SprintLink } from "@/modules/sprints/types";
import { toTaskFormValues, type CreateTaskFormValues } from "@/modules/tasks/create-task-schema";
import { getAssigneeOptions, getTaskCard, type AssigneeOption } from "@/modules/tasks/service";
import type { TaskCard } from "@/modules/tasks/types";

import { parseTaskId } from "./task-id";

/**
 * Контроллер страницы задачи: проверяет id из адреса и зовёт сервис. В базу не ходит.
 * Неверный id или задачи нет — страница «Задача не найдена» (404).
 * cache: заголовок вкладки и сама страница берут одну и ту же карточку за один запрос к базе.
 */
export const loadTaskCard = cache(async (rawId: string): Promise<TaskCard> => {
  const id = parseTaskId(rawId);
  if (id === null) notFound();
  await getCurrentUser();

  // «Сегодня» берём только во время настоящего запроса: в заготовке страницы дата устарела бы.
  await io();
  const card = await getTaskCard(id, toLocalIsoDate(new Date()));
  if (card === null) notFound();
  return card;
});

/** Спринт задачи для карточки. */
export async function loadTaskSprint(rawId: string): Promise<SprintLink | null> {
  const id = parseTaskId(rawId);
  if (id === null) return null;
  await getCurrentUser();
  return getTaskSprint(id);
}

/** Разборы задачи для ссылок на её странице. */
export async function loadTaskCases(rawId: string): Promise<TaskCaseView[]> {
  const id = parseTaskId(rawId);
  if (id === null) return [];
  await getCurrentUser();
  return getTaskCases(id);
}

/** Кого можно выбрать исполнителем в форме редактирования. */
export async function loadAssigneeOptions(): Promise<AssigneeOption[]> {
  await getCurrentUser();
  return getAssigneeOptions();
}

/** Стартовые значения формы редактирования из карточки задачи. */
export function toEditFormValues(task: TaskCard): CreateTaskFormValues {
  return toTaskFormValues({
    title: task.title,
    assigneeId: task.assigneeId,
    estimateHours: task.estimateHours,
    dueDate: task.dueDate,
    status: task.status,
    riceReach: task.rice.reach,
    riceImpact: task.rice.impact,
    riceConfidence: task.rice.confidence,
    riceEffort: task.rice.effort,
  });
}
