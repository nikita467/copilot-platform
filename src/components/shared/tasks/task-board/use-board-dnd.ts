"use client";

import {
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { useMemo, useState } from "react";

import messages from "@/messages/ru.json";
import { isTaskStatus } from "@/modules/tasks/task-board-move";
import { getTaskStatusLabel, type TaskStatus } from "@/modules/tasks/task-status";
import type { TaskBoardColumn, TaskListItem } from "@/modules/tasks/types";

import { boardKeyboardCoordinates } from "./board-keyboard";

const t = messages.TaskBoard.dnd;

/** Мышью: над какой колонкой курсор. Клавиатурой курсора нет — тогда по пересечению с колонкой. */
const collisionDetection: CollisionDetection = (args) => {
  const byPointer = pointerWithin(args);
  return byPointer.length > 0 ? byPointer : rectIntersection(args);
};

function fill(template: string, task: TaskListItem | undefined, status: unknown): string {
  return template
    .replace("{title}", task?.title ?? "")
    .replace("{status}", isTaskStatus(status) ? getTaskStatusLabel(status) : "");
}

type UseBoardDndInput = {
  columns: TaskBoardColumn[];
  onDrop: (taskId: string, toStatus: TaskStatus) => void;
};

/** Всё, что нужно DndContext доски: сенсоры, голосовые подсказки и обработчики. */
export function useBoardDnd({ columns, onDrop }: UseBoardDndInput) {
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);

  const tasks = useMemo(
    () => new Map(columns.flatMap((column) => column.items.map((task) => [task.id, task]))),
    [columns],
  );
  const taskOf = (id: UniqueIdentifier) => tasks.get(String(id));

  const sensors = useSensors(
    // Сдвиг на 8 px до начала переноса: обычный клик по ручке не превращается в перенос.
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    // На телефоне — после короткого удержания, чтобы не мешать прокрутке доски.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: boardKeyboardCoordinates }),
  );

  const announcements: Announcements = {
    onDragStart: ({ active }) => fill(t.start, taskOf(active.id), taskOf(active.id)?.status),
    onDragOver: ({ over }) => (over ? fill(t.over, undefined, over.id) : t.outside),
    onDragEnd: ({ active, over }) => {
      const task = taskOf(active.id);
      if (!over || over.id === task?.status) return fill(t.same, task, task?.status);
      return fill(t.dropped, task, over.id);
    },
    onDragCancel: ({ active }) => fill(t.cancelled, taskOf(active.id), taskOf(active.id)?.status),
  };

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    if (over && isTaskStatus(over.id)) onDrop(String(active.id), over.id);
  }

  return {
    activeTask: activeId === null ? undefined : taskOf(activeId),
    contextProps: {
      sensors,
      collisionDetection,
      accessibility: { announcements, screenReaderInstructions: { draggable: t.instructions } },
      onDragStart: ({ active }: { active: { id: UniqueIdentifier } }) => setActiveId(active.id),
      onDragEnd: handleDragEnd,
      onDragCancel: () => setActiveId(null),
    },
  };
}
