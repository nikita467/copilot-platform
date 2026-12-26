import { KeyboardCode, type KeyboardCoordinateGetter } from "@dnd-kit/core";

import { isTaskStatus } from "@/modules/tasks/task-board-move";
import { TASK_STATUSES, type TaskStatus } from "@/modules/tasks/task-status";

/** Отступ от левого верхнего угла колонки, куда встаёт карточка при переносе стрелками. */
const COLUMN_PADDING = 12;

/** Статус колонки, над которой карточка сейчас, а если ни над какой — её исходная колонка. */
function currentColumn(over: unknown, fromStatus: unknown): TaskStatus | null {
  if (isTaskStatus(over)) return over;
  return isTaskStatus(fromStatus) ? fromStatus : null;
}

/**
 * Клавиатура для доски: стрелки влево и вправо переносят карточку сразу в соседнюю колонку,
 * а не сдвигают её на пару пикселей, как по умолчанию. Вверх и вниз ничего не делают:
 * порядок внутри колонки задаёт сортировка.
 */
export const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const step = event.code === KeyboardCode.Right ? 1 : event.code === KeyboardCode.Left ? -1 : 0;
  if (step === 0) return undefined;
  event.preventDefault();

  const from = currentColumn(context.over?.id, context.active?.data.current?.status);
  if (from === null) return undefined;

  const target = TASK_STATUSES[TASK_STATUSES.indexOf(from) + step];
  const rect = target === undefined ? undefined : context.droppableRects.get(target);
  if (!rect) return undefined;

  return { x: rect.left + COLUMN_PADDING, y: rect.top + COLUMN_PADDING };
};
