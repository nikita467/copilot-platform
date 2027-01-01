import { HOME_HREF } from "@/components/shared/app-shell/nav-items";
import type { NotificationItem } from "@/modules/notifications/types";

/** Уведомление для экрана: дата — ISO-строка для <time> и готовая подпись. */
export type NotificationView = Omit<NotificationItem, "createdAt"> & {
  createdAt: string;
  createdAtLabel: string;
};

/** Параметр адреса, который открывает панель ассистента с карточкой предложения. */
export const PROPOSAL_PARAM = "proposal";

/**
 * Куда ведёт уведомление. Предложение ассистента — на задачу с открытой карточкой поверх;
 * если задачи уже нет — на дашборд с той же карточкой. null — вести некуда.
 */
export function getNotificationHref({
  taskId,
  proposalId,
}: Pick<NotificationView, "taskId" | "proposalId">): string | null {
  if (proposalId === null) return taskId === null ? null : `/tasks/${taskId}`;
  const page = taskId === null ? HOME_HREF : `/tasks/${taskId}`;
  return `${page}?${PROPOSAL_PARAM}=${proposalId}`;
}

const MAX_BADGE_COUNT = 99;

/** Число на значке колокольчика: место маленькое, поэтому больше 99 — «99+». */
export function formatBadgeCount(count: number): string {
  return count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(count);
}
