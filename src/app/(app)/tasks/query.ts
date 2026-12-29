import { z } from "zod";

import { DISPLAY_STATUSES } from "@/modules/tasks/task-status";
import { TASK_LIST_SORTS } from "@/modules/tasks/types";

/** Вид страницы «Задачи»: таблица, доска или бэклог. */
export const TASK_VIEWS = ["list", "board", "backlog"] as const;
export type TaskView = (typeof TASK_VIEWS)[number];

/**
 * Параметры адреса /tasks?view=…&status=…&sort=…&assignee=…
 * Адрес может набрать кто угодно, поэтому любое неверное значение молча заменяется на значение
 * по умолчанию: страница не падает, а показывает все задачи списком по сроку.
 * assignee — id исполнителя (uuid): задачи одного человека, в списке и на доске. Сюда ведёт поиск в шапке.
 */
export const taskListQuerySchema = z.object({
  view: z.enum(TASK_VIEWS).catch("list"),
  status: z.enum(["all", ...DISPLAY_STATUSES]).catch("all"),
  sort: z.enum(TASK_LIST_SORTS).catch("due"),
  assignee: z.uuid().nullable().catch(null),
});

export type TaskListQuery = z.infer<typeof taskListQuerySchema>;

/** Для ссылок исполнитель необязателен: в бэклоге его нет. */
type TaskListHrefInput = Omit<TaskListQuery, "assignee"> & { assignee?: string | null };

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function parseTaskListQuery(searchParams: RawSearchParams): TaskListQuery {
  return taskListQuerySchema.parse(searchParams);
}

/** `?created=1` — сюда перевели сразу после создания задачи: показываем «Задача создана». */
export function isJustCreated(searchParams: RawSearchParams): boolean {
  return searchParams.created === "1";
}

/**
 * Адрес страницы с нужными параметрами; значения по умолчанию в адрес не пишем.
 * На доске фильтра по статусу нет (колонки и есть статусы), поэтому status туда не попадает.
 * В бэклоге нет ни фильтра, ни выбора порядка: там всегда «К выполнению» по RICE.
 * Фильтр по исполнителю есть в списке и на доске: при смене вида он сохраняется.
 */
export function buildTaskListHref({ view, status, sort, assignee }: TaskListHrefInput): string {
  if (view === "backlog") return "/tasks?view=backlog";
  const params = new URLSearchParams();
  if (view === "board") params.set("view", view);
  if (view === "list" && status !== "all") params.set("status", status);
  if (sort !== "due") params.set("sort", sort);
  if (assignee) params.set("assignee", assignee);
  const query = params.toString();
  return query ? `/tasks?${query}` : "/tasks";
}

/** Список задач одного человека — сюда ведёт строка «Люди» в поиске. */
export function buildAssigneeTasksHref(assigneeId: string): string {
  return buildTaskListHref({ view: "list", status: "all", sort: "due", assignee: assigneeId });
}
