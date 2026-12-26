import type { TaskStatus } from "@/modules/tasks/task-status";

// Единственное место, где считается нагрузка: дашборд, /team, ассистент и агент берут числа отсюда.

type TaskEffort = {
  status: TaskStatus;
  estimateHours: number | null;
  deletedAt?: Date | null;
};

type Hours = { busyHours: number; capacityHours: number };

/** Меньше 80% — normal, от 80% до 100% включительно — attention, больше 100% — overload. */
export type LoadLevel = "normal" | "attention" | "overload";

/** Оценки хранятся с точностью до 0,1 ч. Без округления 0,1 + 0,2 дало бы 0,30000000000000004. */
const roundHours = (hours: number) => Math.round(hours * 10) / 10;

/** Занимает ли задача время: готовые и удалённые — нет. */
export function isUnfinished({ status, deletedAt }: Omit<TaskEffort, "estimateHours">): boolean {
  return status !== "done" && !deletedAt;
}

/**
 * Сколько часов занято у участника: сумма оценок его незакрытых задач.
 * Готовые и удалённые задачи не считаются, задачи без оценки — как 0.
 */
export function getBusyHours(memberTasks: TaskEffort[]): number {
  return roundHours(
    memberTasks.filter(isUnfinished).reduce((sum, task) => sum + (task.estimateHours ?? 0), 0),
  );
}

/**
 * Уровень нагрузки. Считается по часам, а не по округлённому проценту:
 * 30,1 ч из 30 на экране — 100%, но это уже перегруз. null — норма 0 часов.
 */
export function getLoadLevel({ busyHours, capacityHours }: Hours): LoadLevel | null {
  if (capacityHours <= 0) return null;
  // Сравниваем десятые доли часа: целые числа не дают ошибок округления на границах.
  const busyTenths = Math.round(busyHours * 10);
  if (busyTenths > capacityHours * 10) return "overload";
  return busyTenths >= capacityHours * 8 ? "attention" : "normal";
}

/** Нагрузка больше 100%. Ровно 100% — ещё не перегруз. */
export function isOverloaded(hours: Hours): boolean {
  return getLoadLevel(hours) === "overload";
}

/** Сколько часов ещё свободно. При перегрузе — 0, а не минус. */
export function getRemainingHours({ busyHours, capacityHours }: Hours): number {
  return Math.max(0, roundHours(capacityHours - busyHours));
}

/**
 * Загрузка в процентах от недельной мощности, округлённая до целого: 38 из 30 → 127.
 * null — если мощность 0: процент от нуля не имеет смысла.
 */
export function getLoadPercent(busyHours: number, weeklyCapacityHours: number): number | null {
  if (weeklyCapacityHours <= 0) return null;
  return Math.round((busyHours / weeklyCapacityHours) * 100);
}
