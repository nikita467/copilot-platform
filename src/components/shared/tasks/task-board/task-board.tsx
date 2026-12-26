"use client";

import { DndContext, DragOverlay } from "@dnd-kit/core";
import { useOptimistic, useRef, useState, useTransition } from "react";

import { changeTaskStatusAction } from "@/app/(app)/tasks/[id]/actions";
import {
  INITIAL_STATUS_CHANGE_STATE,
  type StatusChangeState,
} from "@/app/(app)/tasks/[id]/status-change-state";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { moveTaskOnBoard, runTaskMove } from "@/modules/tasks/task-board-move";
import type { TaskStatus } from "@/modules/tasks/task-status";
import type { TaskBoardColumn, TaskListSort } from "@/modules/tasks/types";

import { BoardCardPreview } from "./board-card-view";
import { BoardColumn, type BoardFocus } from "./board-column";
import { BoardRegion } from "./board-column-view";
import { useBoardDnd } from "./use-board-dnd";

/** Сохранение статуса — то же серверное действие, что на карточке задачи (Zod, транзакция, журнал). */
function saveStatus(taskId: string, status: TaskStatus) {
  const formData = new FormData();
  formData.set("status", status);
  return changeTaskStatusAction(taskId, INITIAL_STATUS_CHANGE_STATE, formData);
}

type Move = { taskId: string; to: TaskStatus };

type TaskBoardProps = {
  columns: TaskBoardColumn[];
  sort: TaskListSort;
  /** Сегодня, YYYY-MM-DD, как на сервере: от неё считается «Просрочено» у перенесённой карточки. */
  today: string;
};

/**
 * Доска задач. Статус меняется перетаскиванием или через меню на карточке.
 * Карточка переезжает сразу (useOptimistic), не дожидаясь сервера. Если сохранить не удалось,
 * React сам возвращает прежние колонки — карточка встаёт на место, а ниже видна причина.
 */
export function TaskBoard({ columns, sort, today }: TaskBoardProps) {
  const [pending, startTransition] = useTransition();
  const [shown, showMove] = useOptimistic(columns, (state, move: Move) =>
    moveTaskOnBoard(state, move.taskId, move.to, { sort, today }),
  );
  const [result, setResult] = useState<StatusChangeState>(INITIAL_STATUS_CHANGE_STATE);
  const [focus, setFocus] = useState<BoardFocus | null>(null);
  const focusCounter = useRef(0);

  function changeStatus(taskId: string, to: TaskStatus, focusTarget: BoardFocus["target"]) {
    if (pending) return;
    startTransition(async () => {
      showMove({ taskId, to });
      const outcome = await runTaskMove({
        columns,
        taskId,
        toStatus: to,
        save: saveStatus,
        sort,
        today,
      });
      if (!outcome) return;
      setResult({ message: outcome.message, isError: outcome.isError });
      // Карточка — уже в новой колонке или вернулась на место. Фокус идёт за ней в обоих случаях.
      focusCounter.current += 1;
      setFocus({ taskId, target: focusTarget, key: focusCounter.current });
    });
  }

  const { activeTask, contextProps } = useBoardDnd({
    columns: shown,
    onDrop: (taskId, to) => changeStatus(taskId, to, "handle"),
  });

  return (
    <div className="flex flex-col gap-2">
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p
        role="status"
        className={cn("min-h-5 text-sm", result.isError ? "text-destructive" : "text-foreground")}
      >
        {pending ? messages.TaskCard.edit.statusSaving : result.message}
      </p>
      {/* Постоянный id: иначе подсказки dnd-kit получат разные id на сервере и в браузере. */}
      <DndContext id="task-board" {...contextProps}>
        <BoardRegion>
          {shown.map((column) => (
            <BoardColumn
              key={column.status}
              column={column}
              busy={pending}
              focus={focus}
              onChangeStatus={(task, to) => changeStatus(task.id, to, "menu")}
            />
          ))}
        </BoardRegion>
        {/* Без анимации возврата: так спокойнее, в том числе при «уменьшить движение». */}
        <DragOverlay dropAnimation={null}>
          {activeTask ? <BoardCardPreview task={activeTask} /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
