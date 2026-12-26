import { z } from "zod";

import { NOTIFICATION_FILTERS, type NotificationFilter } from "@/modules/notifications/types";

/**
 * Параметр адреса /notifications?filter=…
 * Адрес может набрать кто угодно: неверное значение молча заменяется на «Непрочитанные».
 */
const notificationQuerySchema = z.object({
  filter: z.enum(NOTIFICATION_FILTERS).catch("unread"),
});

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function parseNotificationFilter(searchParams: RawSearchParams): NotificationFilter {
  return notificationQuerySchema.parse(searchParams).filter;
}

/** Значение по умолчанию в адрес не пишем. */
export function buildNotificationsHref(filter: NotificationFilter): string {
  return filter === "unread" ? "/notifications" : `/notifications?filter=${filter}`;
}

const notificationIdSchema = z.uuid();

/** id приходит из браузера: всё, что не uuid, — null. */
export function parseNotificationId(raw: unknown): string | null {
  const result = notificationIdSchema.safeParse(raw);
  return result.success ? result.data : null;
}
