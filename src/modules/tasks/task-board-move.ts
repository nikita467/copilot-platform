import messages from "@/messages/ru.json";
import { sortTasks } from "@/modules/tasks/task-list";
import {
  getDisplayStatus,
  getTaskStatusLabel,
  TASK_STATUSES,
  type TaskStatus,
} from "@/modules/tasks/task-status";
import type { TaskBoardColumn, TaskListItem, TaskListSort } from "@/modules/tasks/types";

// Перенос карточки между колонками доски. Чистые функции: без React и без базы,
// поэтому их легко проверить тестами. Файл нарочно без импортов базы: он работает в браузере.

export type TaskMove = {
  task: TaskListItem;
  from: TaskStatus;
  to: TaskStatus;
};

export function isTaskStatus(value: unknown): value is TaskStatus {
  return TASK_STATUSES.some((status) => status === value);
}

function findTask(columns: TaskBoardColumn[], taskId: string): TaskListItem | undefined {
  for (const column of columns) {
    const task = column.items.find((item) => item.id === taskId);
    if (task) return task;
  }
  return undefined;
}

/**
 * Что именно переносим. null — переносить нечего: задачи нет, цель не колонка доски
 * или карточку положили в её же колонку (сохранять нечего, журнал не пишем).
 */
export function planTaskMove(
  columns: TaskBoardColumn[],
  taskId: string,
  toStatus: unknown,
): TaskMove | null {
  const task = findTask(columns, taskId);
  if (!task || !isTaskStatus(toStatus) || task.status === toStatus) return null;
  return { task, from: task.status, to: toStatus };
}

type BoardContext = {
  /** Порядок внутри колонок — тот, что выбран на странице. */
  sort: TaskListSort;
  /** Сегодня, YYYY-MM-DD: от неё заново считается «Просрочено». */
  today: string;
};

/**
 * Новые колонки, где задача уже в колонке `toStatus`. Исходные колонки не меняются.
 * Карточка встаёт по выбранному порядку, а «Просрочено» считается заново:
 * в «Готово» метка пропадает, при возврате из «Готово» может появиться снова.
 */
export function moveTaskOnBoard(
  columns: TaskBoardColumn[],
  taskId: string,
  toStatus: TaskStatus,
  { sort, today }: BoardContext,
): TaskBoardColumn[] {
  const task = findTask(columns, taskId);
  if (!task) return columns;

  const moved: TaskListItem = {
    ...task,
    status: toStatus,
    displayStatus: getDisplayStatus({ status: toStatus, dueDate: task.dueDate }, today),
  };

  return columns.map((column) => {
    const rest = column.items.filter((item) => item.id !== taskId);
    if (column.status !== toStatus) {
      return rest.length === column.items.length ? column : { ...column, items: rest };
    }
    return { ...column, items: sortTasks([...rest, moved], sort) };
  });
}

/** Ответ сохранения: тот же вид, что отдаёт серверное действие смены статуса. */
export type TaskMoveSaveResult = { message: string | null; isError: boolean };

export type TaskMoveOutcome = {
  /** Колонки, которые надо показать: после переноса или, при ошибке, как были. */
  columns: TaskBoardColumn[];
  message: string;
  isError: boolean;
};

type RunTaskMoveInput = BoardContext & {
  columns: TaskBoardColumn[];
  taskId: string;
  toStatus: unknown;
  save: (taskId: string, status: TaskStatus) => Promise<TaskMoveSaveResult>;
};

export function movedMessage(task: TaskListItem, status: TaskStatus): string {
  return messages.TaskBoard.moved
    .replace("{title}", task.title)
    .replace("{status}", getTaskStatusLabel(status));
}

/**
 * Перенос целиком: сохранить и решить, что показать.
 * Если сервер отказал или запрос упал, колонки возвращаются как были, а пользователь видит причину.
 * null — переносить нечего, ничего не сохраняли.
 */
export async function runTaskMove({
  columns,
  taskId,
  toStatus,
  save,
  ...context
}: RunTaskMoveInput): Promise<TaskMoveOutcome | null> {
  const move = planTaskMove(columns, taskId, toStatus);
  if (!move) return null;

  let result: TaskMoveSaveResult;
  try {
    result = await save(move.task.id, move.to);
  } catch {
    result = { message: messages.TaskBoard.moveFailed, isError: true };
  }

  if (result.isError) {
    return {
      columns,
      message: result.message ?? messages.TaskBoard.moveFailed,
      isError: true,
    };
  }
  return {
    columns: moveTaskOnBoard(columns, move.task.id, move.to, context),
    message: movedMessage(move.task, move.to),
    isError: false,
  };
}
