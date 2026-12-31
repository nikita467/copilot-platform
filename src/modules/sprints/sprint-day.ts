import { shiftIsoDate, toLocalIsoDate } from "@/lib/date";
import { getValueBefore, isStatus, type TaskChange } from "@/modules/sprints/sprint-tasks";
import type {
  SprintDay,
  SprintDayEvent,
  SprintDayKind,
  SprintDayPerson,
  SprintDayTask,
} from "@/modules/sprints/types";
import type { TaskStatus } from "@/modules/tasks/task-status";

// Кто что делал в выбранный день спринта (ADR 0023). Только чистые функции: базу читает сервис.

export type SprintDates = { startDate: string; endDate: string; closedAt: Date | null };

/** Сколько задача пробыла в спринте. Убрали и добавили снова — это две записи. */
export type SprintDayLink = {
  taskId: string;
  title: string;
  status: TaskStatus;
  assigneeId: string | null;
  dueDate: string | null;
  addedAt: Date;
  removedAt: Date | null;
};

type Source = {
  links: SprintDayLink[];
  /** Правки задач позже конца предыдущего дня, в любом порядке. */
  changes: TaskChange[];
  nameOf: (memberId: string) => string;
};

/** Последняя миллисекунда дня: всё, что позже, — уже следующий день. */
export function getDayEnd(date: string): Date {
  return new Date(new Date(`${shiftIsoDate(date, 1)}T00:00:00`).getTime() - 1);
}

/** День из адреса, если он есть в спринте. Иначе сегодня или день закрытия, в пределах спринта. */
export function pickSprintDay(sprint: SprintDates, day: string | null, today: string): string {
  const { startDate, endDate, closedAt } = sprint;
  if (day !== null && day >= startDate && day <= endDate) return day;
  const wanted = closedAt ? toLocalIsoDate(closedAt) : today;
  if (wanted < startDate) return startDate;
  return wanted > endDate ? endDate : wanted;
}

export function getSprintDayKind(
  { closedAt }: Pick<SprintDates, "closedAt">,
  date: string,
  today: string,
): SprintDayKind {
  if (closedAt) return date > toLocalIsoDate(closedAt) ? "closed" : "past";
  if (date === today) return "today";
  return date < today ? "past" : "future";
}

type State = { at: Date; status: TaskStatus; assigneeId: string | null };

/** Какой задача была в момент `at`: откатываем всё, что изменилось позже. */
function getStateAt(link: SprintDayLink, changes: TaskChange[], at: Date): State {
  const status = getValueBefore(changes, "status", at);
  const assigneeId = getValueBefore(changes, "assigneeId", at);
  return {
    at,
    status: isStatus(status) ? status : link.status,
    assigneeId:
      assigneeId === null || typeof assigneeId === "string" ? assigneeId : link.assigneeId,
  };
}

/** Состояния задачи за день, пока она была в спринте: в начале и после каждой правки. */
function getStates(link: SprintDayLink, changes: TaskChange[], from: Date, to: Date): State[] {
  const start = link.addedAt > from ? link.addedAt : from;
  const end = link.removedAt && link.removedAt < to ? link.removedAt : to;
  if (start > end) return [];
  const times = changes
    .map(({ createdAt }) => createdAt)
    .filter((at) => at > start && at <= end)
    .sort((a, b) => a.getTime() - b.getTime());
  return [start, ...times].map((at) => getStateAt(link, changes, at));
}

const isActive = ({ status }: State) => status === "in_progress" || status === "review";

type OwnedEvent = { assigneeId: string | null; event: SprintDayEvent };

/** События дня. Каждое — у того, за кем задача была сразу после него. */
function getEvents(
  link: SprintDayLink,
  states: State[],
  { from, to, nameOf }: { from: Date; to: Date; nameOf: Source["nameOf"] },
): OwnedEvent[] {
  const toName = (id: string | null) => (id === null ? null : nameOf(id));
  const [first] = states;
  const last = states[states.length - 1];
  const events: OwnedEvent[] = [];
  const push = (assigneeId: string | null, event: SprintDayEvent) =>
    events.push({ assigneeId, event });

  if (link.addedAt > from) {
    push(first.assigneeId, { type: "added", at: link.addedAt.toISOString() });
  }
  states.slice(1).forEach((state, index) => {
    const before = states[index];
    const at = state.at.toISOString();
    if (state.assigneeId !== before.assigneeId) {
      const names = { from: toName(before.assigneeId), to: toName(state.assigneeId) };
      push(state.assigneeId, { type: "assignee", ...names, at });
    }
    if (state.status !== before.status) {
      push(state.assigneeId, { type: "status", status: state.status, at });
    }
  });
  if (link.removedAt && link.removedAt <= to) {
    push(last.assigneeId, { type: "removed", at: link.removedAt.toISOString() });
  }
  return events;
}

type Entry = { assigneeId: string | null; task: SprintDayTask | null };

/** Задача у каждого, за кем она была в этот день. task: null — человек над ней не работал. */
function toWorkEntries(
  link: SprintDayLink,
  changes: TaskChange[],
  { from, to, date, kind, nameOf }: DayContext,
): Entry[] {
  const states = getStates(link, changes, from, to);
  if (states.length === 0) return [];
  const events = getEvents(link, states, { from, to, nameOf });
  const last = states[states.length - 1];
  const stillHere = link.removedAt === null || link.removedAt > to;

  return [...new Set(states.map(({ assigneeId }) => assigneeId))].map((assigneeId) => {
    const own = states.filter((state) => state.assigneeId === assigneeId);
    const ownEvents = events.filter((item) => item.assigneeId === assigneeId);
    const due =
      kind === "today" &&
      stillHere &&
      link.dueDate === date &&
      last.status !== "done" &&
      last.assigneeId === assigneeId;
    const shown = own.some(isActive) || ownEvents.length > 0 || due;
    return {
      assigneeId,
      task: shown
        ? {
            taskId: link.taskId,
            title: link.title,
            status: own[own.length - 1].status,
            due,
            events: ownEvents.map(({ event }) => event),
          }
        : null,
    };
  });
}

/** Будущий день: только сроки незавершённых задач. Что будут делать, мы не знаем. */
function toDueEntries(link: SprintDayLink, date: string): Entry[] {
  if (link.removedAt || link.status === "done" || link.dueDate !== date) return [];
  const { taskId, title, status, assigneeId } = link;
  return [{ assigneeId, task: { taskId, title, status, due: true, events: [] } }];
}

/** Задачу убрали и вернули в тот же день: показываем её один раз, с событиями обеих записей. */
function mergeTasks(tasks: SprintDayTask[]): SprintDayTask[] {
  return [...Map.groupBy(tasks, ({ taskId }) => taskId).values()]
    .map((same) => ({
      ...same[same.length - 1],
      events: same.flatMap(({ events }) => events),
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "ru"));
}

/** Люди по алфавиту, задачи без исполнителя — в конце и только если есть что показать. */
function toPeople(entries: Entry[], nameOf: Source["nameOf"]): SprintDayPerson[] {
  return [...Map.groupBy(entries, ({ assigneeId }) => assigneeId)]
    .map(([id, own]) => ({
      id,
      name: id === null ? null : nameOf(id),
      tasks: mergeTasks(own.flatMap(({ task }) => (task ? [task] : []))),
    }))
    .filter(({ id, tasks }) => id !== null || tasks.length > 0)
    .sort((a, b) => {
      if (a.name === null || b.name === null) return a.name === null ? 1 : -1;
      return a.name.localeCompare(b.name, "ru");
    });
}

type DayContext = Pick<Source, "nameOf"> & {
  date: string;
  kind: SprintDayKind;
  from: Date;
  to: Date;
};

/** `date` — день спринта, `today` — сегодня, оба YYYY-MM-DD. */
export function getSprintDay(
  sprint: Pick<SprintDates, "closedAt">,
  date: string,
  today: string,
  { links, changes, nameOf }: Source,
): SprintDay {
  const kind = getSprintDayKind(sprint, date, today);
  if (kind === "closed") return { date, kind, people: [] };
  if (kind === "future") {
    return {
      date,
      kind,
      people: toPeople(
        links.flatMap((l) => toDueEntries(l, date)),
        nameOf,
      ),
    };
  }

  const dayEnd = getDayEnd(date);
  // После закрытия спринт не меняется: что было с задачами позже, к нему не относится.
  const to = sprint.closedAt && sprint.closedAt < dayEnd ? sprint.closedAt : dayEnd;
  const context = { date, kind, from: getDayEnd(shiftIsoDate(date, -1)), to, nameOf };
  const byTask = Map.groupBy(changes, ({ entityId }) => entityId);
  const entries = [...links]
    .sort((a, b) => a.addedAt.getTime() - b.addedAt.getTime())
    .flatMap((link) => toWorkEntries(link, byTask.get(link.taskId) ?? [], context));
  return { date, kind, people: toPeople(entries, nameOf) };
}
