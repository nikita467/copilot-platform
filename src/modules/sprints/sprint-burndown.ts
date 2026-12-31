import { daysBetween, shiftIsoDate, toLocalIsoDate } from "@/lib/date";
import { getDayEnd, getSprintDayKind, type SprintDates } from "@/modules/sprints/sprint-day";
import { getFactsAt, type TaskChange, type TaskFacts } from "@/modules/sprints/sprint-tasks";
import type {
  SprintBurndown,
  SprintBurndownDay,
  SprintLeft,
  SprintVolume,
} from "@/modules/sprints/types";

// Остаток часов по рабочим дням (ADR 0024). Только чистые функции: базу читает сервис.

/** Сколько задача пробыла в спринте. Убрали и добавили снова — это две записи. */
export type BurndownLink = TaskFacts & { taskId: string; addedAt: Date; removedAt: Date | null };

const earliest = (a: Date, b: Date | null) => (b !== null && b < a ? b : a);

/** Рабочие дни спринта, с понедельника по пятницу. Праздников приложение не знает. */
export function getWorkdays(startDate: string, endDate: string): string[] {
  return Array.from({ length: daysBetween(startDate, endDate) + 1 }, (_, index) =>
    shiftIsoDate(startDate, index),
  ).filter((date) => ![0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()));
}

/** С какого момента нужен журнал: позже этого мы восстанавливаем задачи. */
export function getBurndownStart({ startDate, closedAt }: SprintDates): Date {
  return earliest(getDayEnd(shiftIsoDate(startDate, -1)), closedAt);
}

type Fact = TaskFacts & { link: BurndownLink; addedLater: boolean };

/** Каждая задача один раз, по последней записи: её могли убрать и добавить снова. */
const lastByTask = (facts: Fact[]) => [
  ...new Map(facts.map((fact) => [fact.link.taskId, fact])).values(),
];

const sumHours = (facts: Fact[]) =>
  facts.reduce((sum, { estimateHours }) => sum + (estimateHours ?? 0), 0);
const isLeft = ({ status }: Fact) => status !== "done";
const isUnestimated = ({ estimateHours }: Fact) => estimateHours === null;

const toVolume = (facts: Fact[]): SprintVolume => ({
  tasks: facts.length,
  hours: sumHours(facts),
});
const toLeft = (facts: Fact[]): SprintLeft => ({
  planned: sumHours(facts.filter(({ addedLater }) => !addedLater)),
  added: sumHours(facts.filter(({ addedLater }) => addedLater)),
  unestimated: facts.filter(isUnestimated).length,
});

/** `today` — YYYY-MM-DD. `changes` — правки задач позже getBurndownStart, в любом порядке. */
export function getSprintBurndown(
  sprint: SprintDates,
  today: string,
  { links, changes }: { links: BurndownLink[]; changes: TaskChange[] },
): SprintBurndown {
  const { startDate, endDate, closedAt } = sprint;
  const byTask = Map.groupBy(changes, ({ entityId }) => entityId);
  const ordered = [...links].sort((a, b) => a.addedAt.getTime() - b.addedAt.getTime());
  const factAt = (link: BurndownLink, at: Date): Fact => ({
    ...getFactsAt(link, byTask.get(link.taskId) ?? [], at),
    link,
    // Как пометка «Добавлена по ходу» в списке задач (ADR 0022).
    addedLater: toLocalIsoDate(link.addedAt) > startDate,
  });
  const factsAt = (at: Date) =>
    ordered
      .filter(({ addedAt, removedAt }) => addedAt <= at && (removedAt === null || removedAt > at))
      .map((link) => factAt(link, at));
  const leftAt = (at: Date) => factsAt(at).filter(isLeft);

  const spanStart = getBurndownStart(sprint);
  const planningEnd = earliest(getDayEnd(startDate), closedAt);
  // Готовое до начала спринта в план не входит: этой работы в спринте не было.
  const planned = factsAt(planningEnd).filter(({ link }) =>
    isLeft(factAt(link, link.addedAt > spanStart ? link.addedAt : spanStart)),
  );
  const plannedHours = sumHours(planned);

  const end = closedAt ?? getDayEnd(today);
  const nowFacts = factsAt(end);
  const inSprintNow = new Set(nowFacts.map(({ link }) => link.taskId));
  const later = ordered
    .filter(({ addedAt }) => addedAt > planningEnd && addedAt <= end)
    .map((link) => factAt(link, earliest(end, link.removedAt)));
  const removed = ordered
    .filter(
      ({ taskId, removedAt }) =>
        removedAt !== null && removedAt > planningEnd && !inSprintNow.has(taskId),
    )
    .map((link) => factAt(link, link.removedAt ?? end))
    .filter(isLeft);

  const withoutHours = new Set<string>();
  const collect = (facts: Fact[]) => {
    for (const fact of facts) if (isUnestimated(fact)) withoutHours.add(fact.link.taskId);
    return facts;
  };
  collect(planned);
  const now = toLeft(collect(nowFacts.filter(isLeft)));

  const workdays = getWorkdays(startDate, endDate);
  const days = workdays.map((date, index): SprintBurndownDay => {
    const kind = getSprintDayKind(sprint, date, today);
    const known = kind === "past" || kind === "today";
    return {
      date,
      kind,
      plan: plannedHours === 0 ? null : plannedHours * (1 - (index + 1) / workdays.length),
      left: known ? toLeft(collect(leftAt(earliest(getDayEnd(date), closedAt)))) : null,
    };
  });

  return {
    days,
    planned: { tasks: planned.length, hours: plannedHours },
    added: toVolume(lastByTask(later)),
    removed: toVolume(lastByTask(removed)),
    now,
    unestimated: withoutHours.size,
  };
}
