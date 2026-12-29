import { getWeekStart, shiftIsoDate, toLocalIsoDate } from "@/lib/date";
import type { StatusChange } from "@/modules/audit/types";
import type { CycleTime, DeliveryMetrics, Forecast, VelocityWeek } from "@/modules/delivery/types";
import type { TaskListItem } from "@/modules/tasks/types";

// Метрики темпа команды (ADR 0018). Только чистые функции: журнал и задачи читает сервис.

export const VELOCITY_WEEKS = 6;
export const MIN_FORECAST_WEEKS = 4;

const DAY_MS = 24 * 60 * 60 * 1000;

export type DeliveryTask = Pick<TaskListItem, "id" | "status" | "estimateHours">;

type Completion = { estimateHours: number | null; startedAt: Date | null; doneAt: Date };

/**
 * Готовые задачи с датами из журнала. Конец — последний переход в «Готово»: задачу, которую вернули
 * в работу и закрыли снова, считаем один раз. Начало — первый переход «В работе».
 * Нет в журнале перехода в «Готово» — дата неизвестна, и задача в метрики не входит.
 */
function findCompletions(tasks: DeliveryTask[], changes: StatusChange[]): Completion[] {
  const byTask = Map.groupBy(changes, ({ entityId }) => entityId);
  return tasks.flatMap(({ id, status, estimateHours }) => {
    if (status !== "done") return [];
    const history = byTask.get(id) ?? [];
    const doneAt = history.findLast((change) => change.status === "done")?.at;
    if (!doneAt) return [];
    const startedAt = history.find((change) => change.status === "in_progress")?.at ?? null;
    return [
      { estimateHours, startedAt: startedAt && startedAt < doneAt ? startedAt : null, doneAt },
    ];
  });
}

/**
 * Последние полные недели, о которых журнал что-то знает, от старой к новой. Текущая не входит:
 * она не закончилась. Неделя, в середине которой журнал начался, тоже неполная.
 */
function getKnownWeeks(changes: StatusChange[], today: string): string[] {
  if (changes.length === 0) return [];
  const firstDay = toLocalIsoDate(changes[0].at);
  const thisWeek = getWeekStart(today);
  return Array.from({ length: VELOCITY_WEEKS }, (_, index) =>
    shiftIsoDate(thisWeek, (index - VELOCITY_WEEKS) * 7),
  ).filter((weekStart) => weekStart >= firstDay);
}

const sumHours = (items: { estimateHours: number | null }[]) =>
  items.reduce((sum, { estimateHours }) => sum + (estimateHours ?? 0), 0);

const countUnestimated = (items: { estimateHours: number | null }[]) =>
  items.filter(({ estimateHours }) => estimateHours === null).length;

const weekOf = ({ doneAt }: Completion) => getWeekStart(toLocalIsoDate(doneAt));

function toVelocityWeek(weekStart: string, completions: Completion[]): VelocityWeek {
  const closed = completions.filter((completion) => weekOf(completion) === weekStart);
  return {
    weekStart,
    tasks: closed.length,
    hours: sumHours(closed),
    unestimated: countUnestimated(closed),
  };
}

function getMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function getCycleTime(completions: Completion[]): CycleTime | null {
  const days = completions.flatMap(({ startedAt, doneAt }) =>
    startedAt ? [(doneAt.getTime() - startedAt.getTime()) / DAY_MS] : [],
  );
  return days.length === 0 ? null : { medianDays: getMedian(days), count: days.length };
}

const getAverage = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** Границы: остаток работы ÷ средний темп лучшей и худшей половины недель, с округлением вверх. */
function getForecast(tasks: DeliveryTask[], weeks: VelocityWeek[]): Forecast {
  const open = tasks.filter(({ status }) => status !== "done");
  if (open.length === 0) return { kind: "nothing_left" };
  if (weeks.length < MIN_FORECAST_WEEKS) return { kind: "not_enough_history" };
  const remainingHours = sumHours(open);
  if (remainingHours === 0) return { kind: "no_estimates" };

  const paces = weeks.map(({ hours }) => hours).sort((a, b) => a - b);
  const half = Math.ceil(paces.length / 2);
  const slow = getAverage(paces.slice(0, half));
  const fast = getAverage(paces.slice(-half));
  if (fast === 0) return { kind: "no_pace" };
  return {
    kind: "range",
    from: Math.ceil(remainingHours / fast),
    to: slow === 0 ? null : Math.ceil(remainingHours / slow),
    remainingHours,
    unestimated: countUnestimated(open),
  };
}

/** `changes` — смены статусов от старых к новым, `today` — YYYY-MM-DD. */
export function calculateDelivery(
  tasks: DeliveryTask[],
  changes: StatusChange[],
  today: string,
): DeliveryMetrics {
  const completions = findCompletions(tasks, changes);
  const knownWeeks = getKnownWeeks(changes, today);
  const weeks = knownWeeks.map((weekStart) => toVelocityWeek(weekStart, completions));
  return {
    weeks,
    averageHours: weeks.length === 0 ? null : getAverage(weeks.map(({ hours }) => hours)),
    cycleTime: getCycleTime(completions.filter((item) => knownWeeks.includes(weekOf(item)))),
    forecast: getForecast(tasks, weeks),
  };
}
