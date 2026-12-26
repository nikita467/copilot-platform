"use client";

import { CheckCheckIcon, CheckIcon } from "lucide-react";
import { type ReactNode, useRef, useState, useTransition } from "react";

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  type MarkReadState,
} from "@/app/(app)/notifications/actions";
import { NotificationFilterSwitcher } from "@/components/shared/notifications/notification-filter-switcher";
import { NotificationContent } from "@/components/shared/notifications/notification-content";
import type { NotificationView } from "@/components/shared/notifications/notification-view";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { NotificationFilter } from "@/modules/notifications/types";

const t = messages.Notifications;

type NotificationPanelProps = {
  items: NotificationView[];
  /** Есть ли непрочитанные вообще: от этого зависит кнопка «Прочитать все». */
  hasUnread: boolean;
  filter: NotificationFilter;
  filterHrefs: Record<NotificationFilter, string>;
  /** Что показать вместо списка, если он пуст. */
  empty: ReactNode;
};

/**
 * Список уведомлений с кнопками «Прочитано» и «Прочитать все».
 * Нажатая кнопка после сохранения исчезает, поэтому фокус переходит на область списка:
 * иначе человек с клавиатурой оказался бы в начале страницы.
 */
export function NotificationPanel({
  items,
  hasUnread,
  filter,
  filterHrefs,
  empty,
}: NotificationPanelProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<(MarkReadState & { filter: NotificationFilter }) | null>(null);
  const [pending, startTransition] = useTransition();
  // Сообщение относится к вкладке, где нажали кнопку: на другой его не показываем.
  const shown = state?.filter === filter ? state : null;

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
      setState({ ...next, filter });
      if (!next.isError) listRef.current?.focus({ preventScroll: true });
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <NotificationFilterSwitcher current={filter} hrefs={filterHrefs} />
        {hasUnread && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-disabled={pending}
            onClick={() => run(markAllNotificationsReadAction)}
          >
            <CheckCheckIcon aria-hidden data-icon="inline-start" />
            {t.markAllRead}
          </Button>
        )}
      </div>
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p
        role="status"
        className={cn("min-h-5 text-sm", shown?.isError ? "text-destructive" : "text-foreground")}
      >
        {pending ? t.saving : shown?.message}
      </p>
      <div
        ref={listRef}
        role="region"
        aria-label={t.list}
        tabIndex={-1}
        className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        {items.length === 0 ? (
          empty
        ) : (
          <ul className="flex flex-col divide-y rounded-xl border bg-card text-card-foreground">
            {items.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
                <NotificationContent item={item} />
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
        )}
      </div>
    </div>
  );
}
