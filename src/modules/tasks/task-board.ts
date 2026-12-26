import { TASK_STATUSES } from "@/modules/tasks/task-status";
import type { TaskBoardColumn, TaskListItem } from "@/modules/tasks/types";

/**
 * Раскладывает задачи по колонкам доски. Колонок всегда четыре, в порядке TASK_STATUSES,
 * даже если какая-то пустая: доска не должна менять форму.
 * Колонку выбирает статус в базе, а не «Просрочено»: просроченная задача остаётся там,
 * где над ней работают, и просто получает метку. Порядок задач внутри колонки не меняется.
 */
export function groupTasksByStatus(items: TaskListItem[]): TaskBoardColumn[] {
  return TASK_STATUSES.map((status) => ({
    status,
    items: items.filter((item) => item.status === status),
  }));
}
