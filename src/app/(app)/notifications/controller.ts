import type { NotificationView } from "@/components/shared/notifications/notification-view";
import { getCurrentMemberId } from "@/lib/current-member";
import { formatDateTime } from "@/lib/format";
import { logActionError } from "@/lib/log-action-error";
import { getNotifications, getNotificationSummary } from "@/modules/notifications/service";
import type {
  NotificationCounts,
  NotificationFilter,
  NotificationItem,
} from "@/modules/notifications/types";

import { parseNotificationFilter, type RawSearchParams } from "./query";

// Контроллер уведомлений: проверяет параметры адреса и зовёт сервис. В базу не ходит.

/** Дату форматирует сервер: в браузере с другим часовым поясом текст не разойдётся с разметкой. */
function toView({ createdAt, ...item }: NotificationItem): NotificationView {
  return { ...item, createdAt: createdAt.toISOString(), createdAtLabel: formatDateTime(createdAt) };
}

export async function loadNotifications(searchParams: RawSearchParams): Promise<{
  filter: NotificationFilter;
  items: NotificationView[];
  counts: NotificationCounts;
}> {
  const filter = parseNotificationFilter(searchParams);
  const { items, counts } = await getNotifications(await getCurrentMemberId(), filter);
  return { filter, items: items.map(toView), counts };
}

/** Данные колокольчика. null — не загрузились: шапка не должна ронять всю страницу. */
export async function loadNotificationSummary(): Promise<{
  items: NotificationView[];
  unread: number;
} | null> {
  try {
    const { items, counts } = await getNotificationSummary(await getCurrentMemberId());
    return { items: items.map(toView), unread: counts.unread };
  } catch (error) {
    logActionError(error);
    return null;
  }
}
