import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import {
  NOTIFICATION_BODY_MAX_LENGTH,
  NOTIFICATION_TITLE_MAX_LENGTH,
  NOTIFICATION_TYPES,
} from "@/modules/notifications/types";
import { assistantProposals } from "@/modules/proposals/schema";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

export const notificationType = pgEnum("notification_type", NOTIFICATION_TYPES);

/** Уведомления участников команды. Дата уведомления — created_at. */
export const notifications = pgTable(
  "notifications",
  {
    ...baseColumns,
    // Участник команды, а не users: у человека может не быть входа (как автор в audit_log).
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => teamMembers.id),
    type: notificationType("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    taskId: uuid("task_id").references(() => tasks.id),
    // Уведомление о предложении ассистента ведёт к его карточке.
    proposalId: uuid("proposal_id").references(() => assistantProposals.id),
    // Повод уведомления, например «падение конверсии на такой-то неделе»: об одном сообщаем один раз.
    dedupeKey: text("dedupe_key"),
    isRead: boolean("is_read").notNull().default(false),
  },
  (table) => [
    index("notifications_recipient_created_at_idx").on(table.recipientId, table.createdAt.desc()),
    uniqueIndex("notifications_recipient_dedupe_key_idx").on(table.recipientId, table.dedupeKey),
    // Маленький индекс для счётчика в шапке: только непрочитанные.
    index("notifications_unread_idx")
      .on(table.recipientId)
      .where(sql`${table.isRead} = false and ${table.deletedAt} is null`),
    check(
      "notifications_title_length",
      sql`char_length(${table.title}) between 1 and ${sql.raw(String(NOTIFICATION_TITLE_MAX_LENGTH))}`,
    ),
    check(
      "notifications_body_length",
      sql`char_length(${table.body}) <= ${sql.raw(String(NOTIFICATION_BODY_MAX_LENGTH))}`,
    ),
  ],
);

export type NewNotification = typeof notifications.$inferInsert;
