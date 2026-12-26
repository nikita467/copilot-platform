import type { ProposalStatus } from "@/modules/proposals/types";

/**
 * Типы уведомлений. Из этого списка строится enum notification_type в schema.ts.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */
export const NOTIFICATION_TYPES = [
  "task_overdue",
  "member_overload",
  "assistant_suggestion",
  "task_changed",
  "metric_drop",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_FILTERS = ["unread", "all"] as const;
export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

export const NOTIFICATION_TITLE_MAX_LENGTH = 300;
export const NOTIFICATION_BODY_MAX_LENGTH = 1000;

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  /** null — уведомление не про задачу или задачу удалили: ссылки нет. */
  taskId: string | null;
  /** Предложение ассистента, о котором уведомление, и его текущий статус. */
  proposalId: string | null;
  proposalStatus: ProposalStatus | null;
  isRead: boolean;
  createdAt: Date;
};

export type NotificationCounts = { total: number; unread: number };

export type NotificationList = { items: NotificationItem[]; counts: NotificationCounts };
