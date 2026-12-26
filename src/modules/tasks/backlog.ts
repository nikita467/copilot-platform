import { calculateRiceScore } from "@/modules/tasks/rice";
import { compareByRice, type TaskListSource } from "@/modules/tasks/task-list";
import type { BacklogItem } from "@/modules/tasks/types";

// Бэклог — очередь задач «К выполнению» по RICE. Чистые функции: без базы, их легко проверить тестами.

/** Сколько верхних задач получают метку «Сделать первыми». */
export const TOP_PICKS = 3;

/** Поля задачи, из которых строится строка бэклога. */
export type BacklogSource = TaskListSource & { assigneeId: string | null };

type Unranked = Omit<BacklogItem, "rank" | "needsEstimate" | "isTopPick">;

function toUnranked(task: BacklogSource): Unranked {
  const rice = {
    reach: task.riceReach,
    impact: task.riceImpact,
    confidence: task.riceConfidence,
    effort: task.riceEffort,
  };
  return {
    id: task.id,
    title: task.title,
    assigneeId: task.assigneeId,
    assigneeName: task.assigneeName,
    estimateHours: task.estimateHours,
    dueDate: task.dueDate,
    status: task.status,
    rice: { ...rice, score: calculateRiceScore(rice) },
  };
}

/**
 * Бэклог: только задачи со статусом «К выполнению» в базе (просроченные тоже),
 * по RICE по убыванию, неоценённые — в конце. Место в очереди есть у всех;
 * «Сделать первыми» — только у оценённых задач из первых трёх мест.
 * Вызывается заново при каждом запросе, поэтому после правки RICE порядок пересчитан.
 */
export function buildBacklog(tasks: BacklogSource[]): BacklogItem[] {
  return tasks
    .filter((task) => task.status === "todo")
    .map(toUnranked)
    .sort((a, b) => compareByRice(a, b, (item) => item.rice.score))
    .map((item, index) => {
      const rank = index + 1;
      const needsEstimate = item.rice.score === null;
      return { ...item, rank, needsEstimate, isTopPick: !needsEstimate && rank <= TOP_PICKS };
    });
}
