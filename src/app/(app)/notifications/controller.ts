import type { NotificationView } from "@/components/shared/notifications/notification-view";
import { getCurrentMemberId } from "@/lib/current-member";
import { formatDateTime } from "@/lib/format";
import { logActionError } from "@/lib/log-action-error";
import { getNotificationSummary } from "@/modules/notifications/service";
import type { NotificationItem } from "@/modules/notifications/types";

// Контроллер уведомлений: зовёт сервис. В базу не ходит. Своей страницы у раздела нет (ADR 0027).

/** Дату форматирует сервер: в браузере с другим часовым поясом текст не разойдётся с разметкой. */
function toView({ createdAt, ...item }: NotificationItem): NotificationView {
  return { ...item, createdAt: createdAt.toISOString(), createdAtLabel: formatDateTime(createdAt) };
}

/** Данные колокольчика. null — не загрузились: шапка не должна ронять всю страницу. */
export async function loadNotificationSummary(): Promise<{
  items: NotificationView[];
  unread: number;
} | null> {
  try {
    const { items, unread } = await getNotificationSummary(await getCurrentMemberId());
    return { items: items.map(toView), unread };
  } catch (error) {
    logActionError(error);
    return null;
  }
}
