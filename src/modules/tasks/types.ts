import type { DisplayStatus, TaskStatus } from "@/modules/tasks/task-status";
import type { TaskHistoryItem } from "@/modules/tasks/task-history";

/** Строка списка задач: всё, что нужно экрану, уже посчитано. */
export type TaskListItem = {
  id: string;
  title: string;
  assigneeId: string | null;
  assigneeName: string | null;
  estimateHours: number | null;
  /** Срок в виде YYYY-MM-DD. */
  dueDate: string | null;
  /** Точное значение RICE, null — задачу ещё не оценили. */
  riceScore: number | null;
  /** Статус в базе — без «Просрочено». По нему задача попадает в колонку доски. */
  status: TaskStatus;
  displayStatus: DisplayStatus;
};

/** Порядок списка: по сроку (ближние сверху) или по RICE (по убыванию). */
export const TASK_LIST_SORTS = ["due", "rice"] as const;
export type TaskListSort = (typeof TASK_LIST_SORTS)[number];

/** Фильтр по статусу, который видит пользователь, или «все». */
export type TaskListStatusFilter = DisplayStatus | "all";

export type TaskList = {
  items: TaskListItem[];
  /** Сколько задач всего, без фильтра. */
  total: number;
};

/** Колонка доски: один статус из базы и его задачи в выбранном порядке. */
export type TaskBoardColumn = {
  status: TaskStatus;
  items: TaskListItem[];
};

export type TaskBoard = {
  /** Всегда четыре колонки в порядке движения по доске, даже пустые. */
  columns: TaskBoardColumn[];
  /** Сколько задач всего, без фильтра. */
  total: number;
};

/** Составляющие RICE и итог. score — null, если задачу ещё не оценили полностью. */
export type RiceBreakdownValues = {
  reach: number | null;
  impact: number | null;
  confidence: number | null;
  effort: number | null;
  score: number | null;
};

/** Строка бэклога: место в очереди, RICE и метки уже посчитаны. */
export type BacklogItem = {
  /** Место в очереди: 1, 2, 3… */
  rank: number;
  id: string;
  title: string;
  assigneeId: string | null;
  assigneeName: string | null;
  estimateHours: number | null;
  /** Срок в виде YYYY-MM-DD. */
  dueDate: string | null;
  status: TaskStatus;
  rice: RiceBreakdownValues;
  /** Оценки RICE нет или она неполная: задача стоит в конце. */
  needsEstimate: boolean;
  /** Одна из трёх верхних оценённых задач. */
  isTopPick: boolean;
};

/** Карточка задачи: всё, что нужно странице /tasks/[id], уже посчитано. */
export type TaskCard = {
  id: string;
  title: string;
  assigneeId: string | null;
  assigneeName: string | null;
  estimateHours: number | null;
  /** Срок в виде YYYY-MM-DD. */
  dueDate: string | null;
  /** Статус в базе — без «Просрочено». Нужен форме редактирования. */
  status: TaskStatus;
  displayStatus: DisplayStatus;
  rice: {
    reach: number | null;
    impact: number | null;
    confidence: number | null;
    effort: number | null;
    /** null — задачу ещё не оценили полностью. */
    score: number | null;
  };
  /** События журнала по задаче, новые сверху. */
  history: TaskHistoryItem[];
};
