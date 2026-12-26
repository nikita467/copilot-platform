"use client";

import { useDraggable } from "@dnd-kit/core";

import messages from "@/messages/ru.json";
import type { TaskStatus } from "@/modules/tasks/task-status";
import type { TaskListItem } from "@/modules/tasks/types";

import { BoardCardView } from "./board-card-view";
import { BoardDragHandle } from "./board-drag-handle";
import { StatusMenu } from "./status-menu";

const t = messages.TaskBoard;

/** Куда поставить фокус на этой карточке. key меняется при каждом запросе. */
export type CardFocus = { target: "handle" | "menu"; key: number };

type BoardCardProps = {
  task: TaskListItem;
  busy: boolean;
  focus: CardFocus | null;
  onChangeStatus: (task: TaskListItem, status: TaskStatus) => void;
};

/** Карточка задачи на доске. Её можно перетащить за ручку или сменить статус через меню. */
export function BoardCard({ task, busy, focus, onChangeStatus }: BoardCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: task.id,
    data: { status: task.status },
    disabled: busy,
    attributes: { roleDescription: t.dnd.roleDescription },
  });

  return (
    <BoardCardView
      ref={setNodeRef}
      task={task}
      className={isDragging ? "opacity-50" : undefined}
      handle={
        <BoardDragHandle
          taskTitle={task.title}
          attributes={attributes}
          listeners={listeners}
          setActivatorRef={setActivatorNodeRef}
          focusKey={focus?.target === "handle" ? focus.key : null}
        />
      }
      menu={
        <StatusMenu
          taskTitle={task.title}
          current={task.status}
          busy={busy}
          focusKey={focus?.target === "menu" ? focus.key : null}
          onChange={(status) => onChangeStatus(task, status)}
        />
      }
    />
  );
}
