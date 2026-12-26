import { calculateRiceScore } from "@/modules/tasks/rice";
import { getDisplayStatus, type TaskStatus } from "@/modules/tasks/task-status";
import type { TaskListItem, TaskListSort, TaskListStatusFilter } from "@/modules/tasks/types";

// Чистые функции списка задач: без базы, поэтому их легко проверить тестами.

/** Поля задачи, из которых строится строка списка. */
export type TaskListSource = {
  id: string;
  title: string;
  assigneeId: string | null;
  assigneeName: string | null;
  estimateHours: number | null;
  status: TaskStatus;
  dueDate: string | null;
  riceReach: number | null;
  riceImpact: number | null;
  riceConfidence: number | null;
  riceEffort: number | null;
};

/** Строка для экрана: считает RICE и статус («Просрочено» — из срока). `today` — YYYY-MM-DD. */
export function toTaskListItem(task: TaskListSource, today: string): TaskListItem {
  return {
    id: task.id,
    title: task.title,
    assigneeId: task.assigneeId,
    assigneeName: task.assigneeName,
    estimateHours: task.estimateHours,
    dueDate: task.dueDate,
    riceScore: calculateRiceScore({
      reach: task.riceReach,
      impact: task.riceImpact,
      confidence: task.riceConfidence,
      effort: task.riceEffort,
    }),
    status: task.status,
    displayStatus: getDisplayStatus(task, today),
  };
}

/** Оставляет задачи с выбранным статусом экрана. Просроченная задача не попадает в свой исходный статус. */
export function filterTasksByStatus(
  items: TaskListItem[],
  status: TaskListStatusFilter,
): TaskListItem[] {
  if (status === "all") return items;
  return items.filter((item) => item.displayStatus === status);
}

/** Оставляет задачи одного исполнителя. null — фильтра нет, задачи всех. */
export function filterTasksByAssignee(
  items: TaskListItem[],
  assigneeId: string | null,
): TaskListItem[] {
  if (assigneeId === null) return items;
  return items.filter((item) => item.assigneeId === assigneeId);
}

/** Сравнивает так, что пустые значения всегда оказываются в конце. */
function compareNullsLast<T>(a: T | null, b: T | null, compare: (a: T, b: T) => number): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return compare(a, b);
}

const byDueAsc = (a: TaskListItem, b: TaskListItem) =>
  compareNullsLast(a.dueDate, b.dueDate, (x, y) => x.localeCompare(y));

type Titled = { title: string };

const byTitle = (a: Titled, b: Titled) => a.title.localeCompare(b.title, "ru");

/**
 * Порядок «по RICE» для всего приложения: итог по убыванию, без оценки — в конце,
 * при равенстве — по названию, чтобы порядок не прыгал от запроса к запросу.
 * Им пользуются и список, и бэклог.
 */
export function compareByRice<T extends Titled>(
  a: T,
  b: T,
  scoreOf: (item: T) => number | null,
): number {
  return compareNullsLast(scoreOf(a), scoreOf(b), (x, y) => y - x) || byTitle(a, b);
}

/** Новый отсортированный массив, исходный не меняется. При равенстве — по названию. */
export function sortTasks(items: TaskListItem[], sort: TaskListSort): TaskListItem[] {
  if (sort === "rice") {
    return [...items].sort((a, b) => compareByRice(a, b, (item) => item.riceScore));
  }
  return [...items].sort((a, b) => byDueAsc(a, b) || byTitle(a, b));
}
