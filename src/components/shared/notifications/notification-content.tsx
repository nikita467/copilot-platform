import Link from "next/link";

import { NotificationTypeBadge } from "@/components/shared/notifications/notification-type-badge";
import {
  getNotificationHref,
  type NotificationView,
} from "@/components/shared/notifications/notification-view";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Notifications;

const TITLE_CLASS = "text-sm font-medium text-heading break-words";

/** Решение уже приняли: просить о нём больше не нужно. */
const isDecided = ({ proposalStatus }: NotificationView) =>
  proposalStatus !== null && proposalStatus !== "pending";

type NotificationContentProps = {
  item: NotificationView;
  /** Нажали на ссылку: выпадающему списку пора закрыться. */
  onNavigate?: () => void;
};

/** Содержимое уведомления — одинаковое на странице и под колокольчиком. */
export function NotificationContent({ item, onNavigate }: NotificationContentProps) {
  const href = getNotificationHref(item);
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <NotificationTypeBadge type={item.type} />
        {!item.isRead && (
          <span className="inline-flex h-6 items-center rounded-full bg-primary px-2 text-xs font-medium text-primary-foreground">
            {t.isNew}
          </span>
        )}
        <time dateTime={item.createdAt} className="text-xs text-muted-foreground">
          {item.createdAtLabel}
        </time>
      </div>
      {href === null ? (
        <p className={TITLE_CLASS}>{item.title}</p>
      ) : (
        <Link
          href={href}
          onClick={onNavigate}
          className={cn(
            TITLE_CLASS,
            "self-start rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring",
          )}
        >
          {item.title}
        </Link>
      )}
      {item.body && <p className="text-sm break-words">{item.body}</p>}
      {(item.type === "assistant_suggestion" || item.proposalId !== null) && (
        <p className="text-sm font-medium">
          {isDecided(item) ? t.alreadyDecided : t.confirmationNeeded}
        </p>
      )}
    </div>
  );
}
