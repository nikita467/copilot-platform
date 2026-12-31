import type { DisplayStatus, TaskStatus } from "@/modules/tasks/task-status";

// Типы и пределы спринтов. Файл без импортов базы: им пользуются и сервер, и браузер.

export const SPRINT_TITLE_MAX_LENGTH = 80;
export const SPRINT_GOAL_MAX_LENGTH = 300;
/** Больше задач за раз не добавляем: защита от огромного списка из браузера. */
export const MAX_TASKS_PER_ADD = 100;

/** Состояние не хранится: его вычисляют из дат и времени закрытия, как «Просрочено» у задач. */
export const SPRINT_STATES = ["planned", "active", "overdue", "closed"] as const;
export type SprintState = (typeof SPRINT_STATES)[number];

export type SprintTotals = {
  tasks: number;
  done: number;
  hours: number;
  doneHours: number;
  /** Сколько задач без оценки: в часы они не входят. */
  unestimated: number;
};

export type SprintListItem = {
  id: string;
  title: string;
  goal: string | null;
  /** Даты YYYY-MM-DD, обе включительно. */
  startDate: string;
  endDate: string;
  state: SprintState;
  closedAt: string | null;
  totals: SprintTotals;
};

/** Задача в спринте. У закрытого спринта статус и оценка — на момент закрытия. */
export type SprintTaskView = {
  id: string;
  taskId: string;
  title: string;
  assigneeName: string | null;
  estimateHours: number | null;
  status: TaskStatus;
  displayStatus: DisplayStatus;
  addedAt: string;
  /** Добавлена позже первого дня спринта. */
  addedLater: boolean;
  /** Спринт закрыли, а задача не была готова. */
  unfinished: boolean;
};

export type RemovedSprintTask = {
  id: string;
  taskId: string;
  title: string;
  addedAt: string;
  removedAt: string;
  removedBy: string;
};

export type SprintView = SprintListItem & {
  createdBy: string;
  tasks: SprintTaskView[];
  removed: RemovedSprintTask[];
};

/** Задача, которую можно добавить в спринт. */
export type SprintCandidate = {
  id: string;
  title: string;
  assigneeName: string | null;
  estimateHours: number | null;
};

/** Ссылка на спринт в карточке задачи. */
export type SprintLink = { id: string; title: string };

/**
 * Какой это день для спринта: прошедший, сегодня, впереди или уже после закрытия.
 * У закрытого спринта «сегодня» нет: день закрытия — прошедший.
 */
export type SprintDayKind = "past" | "today" | "future" | "closed";

/** Что случилось с задачей за день. */
export type SprintDayEvent =
  | { type: "added" | "removed"; at: string }
  | { type: "status"; status: TaskStatus; at: string }
  /** null — задача была или стала без исполнителя. */
  | { type: "assignee"; from: string | null; to: string | null; at: string };

export type SprintDayTask = {
  taskId: string;
  title: string;
  /** Последний статус за день, пока задача была у этого человека. */
  status: TaskStatus;
  /** Срок в этот день, а задача не готова. Только для сегодняшнего и будущих дней. */
  due: boolean;
  events: SprintDayEvent[];
};

/** Человек и его задачи за день. name: null — задачи без исполнителя. */
export type SprintDayPerson = { id: string | null; name: string | null; tasks: SprintDayTask[] };

export type SprintDay = {
  /** YYYY-MM-DD */
  date: string;
  kind: SprintDayKind;
  people: SprintDayPerson[];
};

/** Сколько часов незавершённых задач осталось в какой-то момент. */
export type SprintLeft = {
  /** Взяли на планировании, до конца первого дня. */
  planned: number;
  /** Добавили по ходу спринта. */
  added: number;
  /** Незавершённые задачи без оценки: в часы они не входят. */
  unestimated: number;
};

/** Рабочий день на графике остатка часов. */
export type SprintBurndownDay = {
  /** YYYY-MM-DD */
  date: string;
  kind: SprintDayKind;
  /** Сколько часов должно остаться к концу дня. null — плана нет: взятые задачи без оценок. */
  plan: number | null;
  /** Остаток на конец дня, сегодня — на сейчас. null — день не наступил или спринт уже закрыт. */
  left: SprintLeft | null;
};

export type SprintVolume = { tasks: number; hours: number };

export type SprintBurndown = {
  days: SprintBurndownDay[];
  /** Что взяли на планировании: от этих часов идёт линия плана. */
  planned: SprintVolume;
  /** Добавили по ходу, даже если задача уже готова или её потом убрали. */
  added: SprintVolume;
  /** Убрали недоделанными после первого дня и не вернули: остаток упал не из-за работы. */
  removed: SprintVolume;
  /** Остаток сейчас, у закрытого спринта — на момент закрытия. */
  now: SprintLeft;
  /** Сколько разных задач не попало в часы хотя бы в один из дней графика. */
  unestimated: number;
};
