"use client";

import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core";
import { GripVerticalIcon } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.TaskBoard.dnd;

type BoardDragHandleProps = {
  taskTitle: string;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
  setActivatorRef: (element: HTMLElement | null) => void;
  /** Меняется — ручка получает фокус. null — не трогать фокус. */
  focusKey: number | null;
};

/**
 * Ручка, за которую тянут карточку. Отдельная кнопка, а не вся карточка: в карточке есть ссылка
 * и меню, и по Tab должно быть понятно, что делает каждый элемент.
 * dnd-kit сам добавляет role, tabIndex и подсказку для скринридера (aria-describedby).
 */
export function BoardDragHandle({
  taskTitle,
  attributes,
  listeners,
  setActivatorRef,
  focusKey,
}: BoardDragHandleProps) {
  const ref = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (focusKey !== null) ref.current?.focus();
  }, [focusKey]);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      {...attributes}
      {...listeners}
      ref={(element: HTMLButtonElement | null) => {
        ref.current = element;
        setActivatorRef(element);
      }}
      aria-label={t.handle.replace("{title}", taskTitle)}
      className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing aria-disabled:cursor-wait"
    >
      <GripVerticalIcon aria-hidden />
    </Button>
  );
}
