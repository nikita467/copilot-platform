"use client";

import { useDroppable } from "@dnd-kit/core";

import type { TaskStatus } from "@/modules/tasks/task-status";
import type { TaskBoardColumn, TaskListItem } from "@/modules/tasks/types";

import { BoardCard, type CardFocus } from "./board-card";
import { BoardColumnView } from "./board-column-view";

/** Какой карточке и куда поставить фокус после переноса. */
export type BoardFocus = CardFocus & { taskId: string };

type BoardColumnProps = {
  column: TaskBoardColumn;
  busy: boolean;
  focus: BoardFocus | null;
  onChangeStatus: (task: TaskListItem, status: TaskStatus) => void;
};

/** Колонка, в которую можно положить карточку, даже если колонка пустая. */
export function BoardColumn({ column, busy, focus, onChangeStatus }: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: column.status });
  return (
    <BoardColumnView
      ref={setNodeRef}
      column={column}
      highlighted={isOver}
      renderCard={(task) => (
        <BoardCard
          task={task}
          busy={busy}
          focus={focus?.taskId === task.id ? focus : null}
          onChangeStatus={onChangeStatus}
        />
      )}
    />
  );
}
