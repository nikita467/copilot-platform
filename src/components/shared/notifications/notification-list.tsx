"use client";

import { CheckCheckIcon, CheckIcon } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  type MarkReadState,
} from "@/app/(app)/notifications/actions";
import { NotificationContent } from "@/components/shared/notifications/notification-content";
import type { NotificationView } from "@/components/shared/notifications/notification-view";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Notifications;

type NotificationListProps = {
  items: NotificationView[];
  /** Есть ли непрочитанные вообще: от этого зависит кнопка «Прочитать все». */
  hasUnread: boolean;
  /** Нажали на ссылку: выпадающему списку пора закрыться. */
  onNavigate: () => void;
};

/**
 * Список уведомлений с кнопками «Отметить прочитанным» и «Прочитать все».
 * Нажатая кнопка после сохранения исчезает, поэтому фокус переходит на область списка:
 * иначе человек с клавиатурой потерял бы место.
 */
export function NotificationList({ items, hasUnread, onNavigate }: NotificationListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<MarkReadState | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<MarkReadState>) {
    if (pending) return;
    startTransition(async () => {
      let next: MarkReadState;
      try {
        next = await action();
      } catch (error) {
        // Сюда попадаем, если запрос не дошёл до сервера.
        console.error(error);
        next = { message: t.saveError, isError: true };
      }
      setState(next);
      if (!next.isError) listRef.current?.focus({ preventScroll: true });
    });
  }

  return (
    <>
      {hasUnread && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 self-start"
          aria-disabled={pending}
          onClick={() => run(markAllNotificationsReadAction)}
        >
          <CheckCheckIcon aria-hidden data-icon="inline-start" />
          {t.markAllRead}
        </Button>
      )}
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p
        role="status"
        className={cn("shrink-0 empty:sr-only", state?.isError && "text-destructive")}
      >
        {pending ? t.saving : state?.message}
      </p>
      {/* Прокручивается только список. tabIndex нужен, чтобы листать его с клавиатуры. */}
      <div
        ref={listRef}
        role="region"
        aria-label={t.list}
        tabIndex={0}
        className="min-h-0 overflow-y-auto rounded-lg border px-3 outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ul className="flex flex-col divide-y">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 py-3">
              <NotificationContent item={item} onNavigate={onNavigate} />
              {!item.isRead && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="self-start"
                  aria-label={t.markReadFor.replace("{title}", () => item.title)}
                  aria-disabled={pending}
                  onClick={() => run(() => markNotificationReadAction(item.id))}
                >
                  <CheckIcon aria-hidden data-icon="inline-start" />
                  {t.markRead}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
