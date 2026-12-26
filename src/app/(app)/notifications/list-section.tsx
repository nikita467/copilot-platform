import { BellIcon, CheckCheckIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { NotificationPanel } from "@/components/shared/notifications/notification-panel";
import messages from "@/messages/ru.json";

import { loadNotifications } from "./controller";
import { buildNotificationsHref, type RawSearchParams } from "./query";

const t = messages.Notifications;

type NotificationListSectionProps = { searchParams: Promise<RawSearchParams> };

/** Фильтр, «Прочитать все» и список — или подсказка, если показывать нечего. */
export async function NotificationListSection({ searchParams }: NotificationListSectionProps) {
  const { filter, items, counts } = await loadNotifications(await searchParams);

  return (
    <NotificationPanel
      items={items}
      hasUnread={counts.unread > 0}
      filter={filter}
      filterHrefs={{ unread: buildNotificationsHref("unread"), all: buildNotificationsHref("all") }}
      empty={
        counts.total === 0 ? (
          <EmptyState icon={BellIcon} title={t.emptyTitle} description={t.emptyDescription} />
        ) : (
          <EmptyState
            icon={CheckCheckIcon}
            title={t.allReadTitle}
            description={t.allReadDescription}
          />
        )
      }
    />
  );
}
