import { io } from "next/cache";

import { currentUserCan, getCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import { toTaskFormValues, type CreateTaskFormValues } from "@/modules/tasks/create-task-schema";
import {
  getAssigneeOptions,
  getBacklog,
  getTaskBoard,
  getTaskList,
  type AssigneeOption,
} from "@/modules/tasks/service";
import type { BacklogItem, TaskBoard, TaskList } from "@/modules/tasks/types";

import { parseTaskListQuery, type RawSearchParams, type TaskListQuery } from "./query";

// Контроллер страницы «Задачи»: проверяет параметры адреса и зовёт сервис. В базу не ходит.

/** «Сегодня» берём только во время настоящего запроса: в заготовке страницы дата устарела бы. */
async function getToday(): Promise<string> {
  await io();
  return toLocalIsoDate(new Date());
}

/**
 * Список задач. Если в адресе есть исполнитель, а такого человека в команде нет,
 * фильтр молча не применяется — как и любой другой неверный параметр адреса.
 */
export async function loadTaskList(
  searchParams: RawSearchParams,
): Promise<TaskList & { query: TaskListQuery; assignee: AssigneeOption | null }> {
  await getCurrentUser();
  const parsed = parseTaskListQuery(searchParams);
  const assignee = parsed.assignee === null ? null : await findAssignee(parsed.assignee);
  const query = { ...parsed, assignee: assignee?.id ?? null };
  const list = await getTaskList({
    status: query.status,
    sort: query.sort,
    today: await getToday(),
    assigneeId: query.assignee,
  });
  return { ...list, query, assignee };
}

async function findAssignee(id: string): Promise<AssigneeOption | null> {
  const options = await getAssigneeOptions();
  return options.find((option) => option.id === id) ?? null;
}

/** Доска и участники для фильтра. Неизвестный исполнитель в адресе — задачи всех, как в списке. */
export async function loadTaskBoard(
  searchParams: RawSearchParams,
): Promise<TaskBoard & { query: TaskListQuery; assignees: AssigneeOption[]; today: string }> {
  await getCurrentUser();
  const parsed = parseTaskListQuery(searchParams);
  const today = await getToday();
  const assignees = await getAssigneeOptions();
  const known = assignees.some(({ id }) => id === parsed.assignee);
  const query = { ...parsed, assignee: known ? parsed.assignee : null };
  const board = await getTaskBoard({ sort: query.sort, today, assigneeId: query.assignee });
  // today нужен доске: перенесённой карточке «Просрочено» считается от той же даты, что и на сервере.
  return { ...board, query, assignees, today };
}

/** Строка бэклога и стартовые значения её формы редактирования. */
export type BacklogRow = { item: BacklogItem; formValues: CreateTaskFormValues };

/**
 * Бэклог и всё, что нужно форме «Изменить RICE»: исполнители и текущие поля каждой задачи.
 * assignees: null — роль не может менять задачи, форма не нужна.
 */
export async function loadBacklog(): Promise<{
  rows: BacklogRow[];
  assignees: AssigneeOption[] | null;
}> {
  const canEdit = await currentUserCan("tasks.edit");
  const [items, assignees] = await Promise.all([
    getBacklog(),
    canEdit ? getAssigneeOptions() : null,
  ]);
  const rows = items.map((item) => ({
    item,
    formValues: toTaskFormValues({
      title: item.title,
      assigneeId: item.assigneeId,
      estimateHours: item.estimateHours,
      dueDate: item.dueDate,
      status: item.status,
      riceReach: item.rice.reach,
      riceImpact: item.rice.impact,
      riceConfidence: item.rice.confidence,
      riceEffort: item.rice.effort,
    }),
  }));
  return { rows, assignees };
}
