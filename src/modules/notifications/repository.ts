import { and, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";

import { getDb, type DbTransaction } from "@/lib/db/client";
import { notifications, type NewNotification } from "@/modules/notifications/schema";
import type {
  NotificationCounts,
  NotificationFilter,
  NotificationItem,
} from "@/modules/notifications/types";
import { assistantProposals } from "@/modules/proposals/schema";
import { tasks } from "@/modules/tasks/schema";

// Запросы к таблице notifications — только здесь. Удалённые (deleted_at) не возвращаются.
// Каждый запрос ограничен получателем: чужие уведомления не прочитать и не изменить.

function ownedBy(recipientId: string) {
  return and(eq(notifications.recipientId, recipientId), isNull(notifications.deletedAt));
}

type SelectOptions = { filter: NotificationFilter; limit?: number };

/** Уведомления получателя, новые сверху. Если задачу удалили, taskId — null. */
export async function selectNotifications(
  recipientId: string,
  { filter, limit }: SelectOptions,
): Promise<NotificationItem[]> {
  const query = getDb()
    .select({
      id: notifications.id,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      taskId: tasks.id,
      proposalId: assistantProposals.id,
      proposalStatus: assistantProposals.status,
      isRead: notifications.isRead,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .leftJoin(tasks, and(eq(notifications.taskId, tasks.id), isNull(tasks.deletedAt)))
    .leftJoin(
      assistantProposals,
      and(
        eq(notifications.proposalId, assistantProposals.id),
        isNull(assistantProposals.deletedAt),
      ),
    )
    .where(
      and(ownedBy(recipientId), filter === "unread" ? eq(notifications.isRead, false) : undefined),
    )
    // id — на случай одинакового времени, чтобы порядок не прыгал.
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .$dynamic();
  return limit === undefined ? query : query.limit(limit);
}

export async function countNotifications(recipientId: string): Promise<NotificationCounts> {
  const [counts] = await getDb()
    .select({
      total: count(),
      unread: sql<number>`count(*) filter (where ${notifications.isRead} = false)`.mapWith(Number),
    })
    .from(notifications)
    .where(ownedBy(recipientId));
  return counts;
}

export async function notificationExists(
  tx: DbTransaction,
  id: string,
  recipientId: string,
): Promise<boolean> {
  const rows = await tx
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.id, id), ownedBy(recipientId)))
    .limit(1);
  return rows.length > 0;
}

/**
 * Отмечает непрочитанные уведомления получателя: одно (`id`) или все.
 * Возвращает id только тех, что действительно изменились: двойное нажатие даст пустой список.
 */
export async function markUnreadAsRead(
  tx: DbTransaction,
  recipientId: string,
  id?: string,
): Promise<string[]> {
  const rows = await tx
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        ownedBy(recipientId),
        eq(notifications.isRead, false),
        id === undefined ? undefined : eq(notifications.id, id),
      ),
    )
    .returning({ id: notifications.id });
  return rows.map((row) => row.id);
}

/**
 * Вставляет уведомления и возвращает id только новых. Если такой `dedupeKey` у получателя уже есть,
 * строка пропускается: это решает база, поэтому и одновременные вызовы не дадут дубля.
 */
export async function insertNotificationsOnce(
  tx: DbTransaction,
  rows: NewNotification[],
): Promise<string[]> {
  if (rows.length === 0) return [];
  const inserted = await tx
    .insert(notifications)
    .values(rows)
    .onConflictDoNothing({ target: [notifications.recipientId, notifications.dedupeKey] })
    .returning({ id: notifications.id });
  return inserted.map(({ id }) => id);
}

export async function setNotificationsProposal(
  tx: DbTransaction,
  ids: string[],
  proposalId: string,
): Promise<void> {
  await tx.update(notifications).set({ proposalId }).where(inArray(notifications.id, ids));
}
