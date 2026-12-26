"use client";

import { useActionState } from "react";

import { changeTaskStatusAction } from "@/app/(app)/tasks/[id]/actions";
import { INITIAL_STATUS_CHANGE_STATE } from "@/app/(app)/tasks/[id]/status-change-state";
import { STATUS_APPEARANCE } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { getTaskStatusLabel, TASK_STATUSES, type TaskStatus } from "@/modules/tasks/task-status";

const t = messages.TaskCard.edit;

const GROUP_LABEL_ID = "status-switcher-label";

type StatusSwitcherProps = {
  taskId: string;
  /** Статус в базе. После смены страница перерисуется с новым значением. */
  current: TaskStatus;
};

/**
 * Быстрая смена статуса: по кнопке на каждый статус. Текущий отмечен (aria-pressed).
 * Неактивные кнопки — через aria-disabled, а не disabled: иначе после нажатия кнопка
 * стала бы недоступной и фокус клавиатуры потерялся бы.
 */
export function StatusSwitcher({ taskId, current }: StatusSwitcherProps) {
  const [state, dispatch, pending] = useActionState(
    changeTaskStatusAction.bind(null, taskId),
    INITIAL_STATUS_CHANGE_STATE,
  );

  function handleClick(event: React.MouseEvent<HTMLButtonElement>, status: TaskStatus) {
    if (pending || status === current) event.preventDefault();
  }

  return (
    <form action={dispatch} className="flex flex-col gap-2">
      <span id={GROUP_LABEL_ID} className="text-xs font-medium text-muted-foreground">
        {t.statusGroup}
      </span>
      <div role="group" aria-labelledby={GROUP_LABEL_ID} className="flex flex-wrap gap-2">
        {TASK_STATUSES.map((status) => {
          const { icon: Icon } = STATUS_APPEARANCE[status];
          const isCurrent = status === current;
          return (
            <Button
              key={status}
              type="submit"
              name="status"
              value={status}
              size="sm"
              variant={isCurrent ? "secondary" : "outline"}
              aria-pressed={isCurrent}
              aria-disabled={isCurrent || pending}
              onClick={(event) => handleClick(event, status)}
              className={cn(isCurrent && "font-semibold", pending && "cursor-wait")}
            >
              <Icon aria-hidden data-icon="inline-start" />
              {getTaskStatusLabel(status)}
            </Button>
          );
        })}
      </div>
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p
        role="status"
        className={cn("min-h-5 text-sm", state.isError ? "text-destructive" : "text-foreground")}
      >
        {pending ? t.statusSaving : state.message}
      </p>
    </form>
  );
}
