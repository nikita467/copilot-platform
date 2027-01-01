import { withTransaction, type DbTransaction } from "@/lib/db/client";
import { recordAuditEvent } from "@/modules/audit/service";
import {
  countUnreadNotifications,
  insertNotificationsOnce,
  markUnreadAsRead,
  notificationExists,
  selectNotifications,
  setNotificationsProposal,
} from "@/modules/notifications/repository";
import type {
  NotificationItem,
  NotificationSummary,
  NotificationType,
} from "@/modules/notifications/types";
import { listTeamMembers } from "@/modules/team/repository";

// Права: человек видит и меняет только свои уведомления. Поэтому каждая функция
// принимает id участника, а репозиторий ограничивает им запросы.

/** Сколько уведомлений показывает список под колокольчиком (ADR 0027). */
export const SUMMARY_LIMIT = 20;

/** Новые сверху. id — на случай одинакового времени, чтобы порядок не прыгал. */
const byNewest = (a: NotificationItem, b: NotificationItem) =>
  b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1);

/**
 * Для колокольчика. Места в списке сначала получают непрочитанные, чтобы старое непрочитанное
 * не потерялось за новыми прочитанными. Порядок — по дате: отмеченное не прыгает вниз.
 */
export async function getNotificationSummary(memberId: string): Promise<NotificationSummary> {
  const [items, unread] = await Promise.all([
    selectNotifications(memberId, SUMMARY_LIMIT),
    countUnreadNotifications(memberId),
  ]);
  return { items: items.toSorted(byNewest), unread };
}

/** По событию на каждое уведомление: запись журнала всегда про одну запись базы. */
async function recordReadEvents(tx: DbTransaction, ids: string[], memberId: string) {
  for (const entityId of ids) {
    await recordAuditEvent(
      {
        actorType: "human",
        actorMemberId: memberId,
        action: "updated",
        entityType: "notification",
        entityId,
        before: { isRead: false },
        after: { isRead: true },
      },
      tx,
    );
  }
}

export type MarkReadResult = { success: true } | { success: false; notFound: true };

/**
 * Отмечает своё уведомление прочитанным. Чужое — «не найдено».
 * Уже прочитанное — успех, но без нового события в журнале.
 */
export async function markNotificationRead(id: string, memberId: string): Promise<MarkReadResult> {
  return withTransaction(async (tx) => {
    const changedIds = await markUnreadAsRead(tx, memberId, id);
    if (changedIds.length === 0 && !(await notificationExists(tx, id, memberId))) {
      return { success: false, notFound: true };
    }
    await recordReadEvents(tx, changedIds, memberId);
    return { success: true };
  });
}

/** Отмечает прочитанными все свои уведомления и возвращает, сколько изменилось. */
export async function markAllNotificationsRead(memberId: string): Promise<number> {
  return withTransaction(async (tx) => {
    const changedIds = await markUnreadAsRead(tx, memberId);
    await recordReadEvents(tx, changedIds, memberId);
    return changedIds.length;
  });
}

type NotificationOnce = {
  type: NotificationType;
  title: string;
  body: string;
  taskId: string | null;
  /** Повод. Об одном поводе человек получает одно уведомление, даже если прочитал прежнее. */
  dedupeKey: string;
};

/**
 * Сообщает продакт-менеджерам команды о чём-то один раз. Возвращает id новых уведомлений:
 * пустой список — об этом уже сообщали.
 */
export async function notifyProductManagersOnce(
  tx: DbTransaction,
  notification: NotificationOnce,
): Promise<string[]> {
  const recipients = (await listTeamMembers(tx)).filter(({ role }) => role === "product_manager");
  const rows = recipients.map(({ id }) => ({ ...notification, recipientId: id }));
  return insertNotificationsOnce(tx, rows);
}

/** Уведомления поведут к карточке этого предложения. */
export async function linkNotificationsToProposal(
  tx: DbTransaction,
  ids: string[],
  proposalId: string,
): Promise<void> {
  await setNotificationsProposal(tx, ids, proposalId);
}
