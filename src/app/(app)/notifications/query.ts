import { z } from "zod";

const notificationIdSchema = z.uuid();

/** id приходит из браузера: всё, что не uuid, — null. */
export function parseNotificationId(raw: unknown): string | null {
  const result = notificationIdSchema.safeParse(raw);
  return result.success ? result.data : null;
}
