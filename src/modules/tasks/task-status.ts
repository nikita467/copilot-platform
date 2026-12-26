import messages from "@/messages/ru.json";

/**
 * Статусы задачи в базе, в порядке движения по доске.
 * Из этого списка строится enum task_status в schema.ts — разойтись они не могут.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */
export const TASK_STATUSES = ["todo", "in_progress", "review", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Статусы для экрана: те же плюс «Просрочено», которое вычисляется из срока. */
export const DISPLAY_STATUSES = [...TASK_STATUSES, "overdue"] as const;
export type DisplayStatus = (typeof DISPLAY_STATUSES)[number];

export function getTaskStatusLabel(status: DisplayStatus): string {
  return messages.TaskStatus[status];
}

type TaskTiming = {
  status: TaskStatus;
  /** Срок в виде YYYY-MM-DD, как его отдаёт база (колонка date). */
  dueDate: string | null;
};

/**
 * Что показать на экране: «Просрочено», если срок уже прошёл, а задача не готова.
 * `today` — сегодняшняя дата в виде YYYY-MM-DD в часовом поясе пользователя;
 * её передаёт вызывающий код, чтобы функция не зависела от часов сервера.
 * В день срока задача ещё не просрочена.
 */
export function getDisplayStatus(task: TaskTiming, today: string): DisplayStatus {
  const isOverdue = task.status !== "done" && task.dueDate !== null && task.dueDate < today;
  return isOverdue ? "overdue" : task.status;
}
