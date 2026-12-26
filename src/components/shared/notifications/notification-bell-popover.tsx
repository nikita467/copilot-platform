"use client";

import { BellIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { NotificationContent } from "@/components/shared/notifications/notification-content";
import {
  formatBadgeCount,
  type NotificationView,
} from "@/components/shared/notifications/notification-view";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import messages from "@/messages/ru.json";

const t = messages.Notifications;

/** null — данные не загрузились. */
type Summary = { items: NotificationView[]; unread: number } | null;

const withCount = (text: string, count: number) => text.replace("{count}", String(count));

/** Кнопка-колокольчик со счётчиком непрочитанных и списком последних уведомлений. */
export function NotificationBellPopover({ summary }: { summary: Summary }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const unread = summary?.unread ?? 0;
  const label = summary === null ? t.bellError : withCount(t.bellCount, unread);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={<Button variant="outline" size="icon" aria-label={label} className="relative" />}
        >
          <BellIcon aria-hidden />
          {unread > 0 && (
            <span
              aria-hidden
              className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-xs leading-none font-semibold text-primary-foreground"
            >
              {formatBadgeCount(unread)}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent align="end" className="w-96 gap-3 p-4">
          <PopoverTitle>{t.recent}</PopoverTitle>
          <RecentList
            summary={summary}
            onNavigate={() => setOpen(false)}
            onRetry={() => router.refresh()}
          />
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className={buttonVariants({ variant: "outline" })}
          >
            {t.openAll}
          </Link>
        </PopoverContent>
      </Popover>
      {/* Всегда в разметке: скринридер сам прочитает новое число, когда оно изменится. */}
      <span aria-live="polite" className="sr-only">
        {summary !== null && withCount(t.unreadStatus, unread)}
      </span>
    </>
  );
}

type RecentListProps = { summary: Summary; onNavigate: () => void; onRetry: () => void };

function RecentList({ summary, onNavigate, onRetry }: RecentListProps) {
  if (summary === null) {
    return <ErrorState title={t.errorTitle} description={t.errorDescription} onRetry={onRetry} />;
  }
  if (summary.items.length === 0) {
    return <EmptyState icon={BellIcon} title={t.emptyTitle} description={t.emptyDescription} />;
  }
  return (
    <ul className="flex flex-col divide-y">
      {summary.items.map((item) => (
        <li key={item.id} className="py-3 first:pt-0 last:pb-0">
          <NotificationContent item={item} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
}
