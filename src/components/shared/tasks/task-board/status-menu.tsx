"use client";

import { EllipsisVerticalIcon } from "lucide-react";
import { useEffect, useRef } from "react";

import { STATUS_APPEARANCE } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import messages from "@/messages/ru.json";
import { isTaskStatus } from "@/modules/tasks/task-board-move";
import { getTaskStatusLabel, TASK_STATUSES, type TaskStatus } from "@/modules/tasks/task-status";

const t = messages.TaskBoard;

type StatusMenuProps = {
  taskTitle: string;
  current: TaskStatus;
  /** Идёт сохранение какой-то задачи на доске: новые смены ждут. */
  busy: boolean;
  /** Меняется — кнопка получает фокус (карточка только что переехала). null — не трогать фокус. */
  focusKey: number | null;
  onChange: (status: TaskStatus) => void;
};

/**
 * Меню смены статуса на карточке доски — запасной способ к перетаскиванию. Клавиатура —
 * силами Base UI: Enter или пробел открывают меню, стрелки выбирают, Enter применяет, Esc закрывает.
 */
export function StatusMenu({ taskTitle, current, busy, focusKey, onChange }: StatusMenuProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Карточка в новой колонке — это новый элемент. Без этого фокус клавиатуры потерялся бы.
  useEffect(() => {
    if (focusKey !== null) triggerRef.current?.focus();
  }, [focusKey]);

  function handleValueChange(value: unknown) {
    if (busy || !isTaskStatus(value) || value === current) return;
    onChange(value);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        ref={triggerRef}
        aria-label={t.statusMenu.replace("{title}", taskTitle)}
        aria-busy={busy || undefined}
        render={<Button type="button" variant="ghost" size="icon" />}
      >
        <EllipsisVerticalIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.statusMenuTitle}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={current} onValueChange={handleValueChange}>
            {TASK_STATUSES.map((status) => {
              const { icon: Icon } = STATUS_APPEARANCE[status];
              return (
                <DropdownMenuRadioItem key={status} value={status} closeOnClick>
                  <Icon aria-hidden />
                  {getTaskStatusLabel(status)}
                </DropdownMenuRadioItem>
              );
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
