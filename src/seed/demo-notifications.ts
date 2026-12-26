import type { NotificationType } from "@/modules/notifications/types";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";

/*
 * Демо-уведомления «Кварты» для Никиты — от его имени человек работает в приложении.
 * Числа в текстах считаются из DEMO_TASKS; за совпадением следит demo-notifications.test.ts.
 */

export type DemoNotification = {
  id: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  body: string;
  taskId: string;
  /** Карточка ассистента, к которой ведёт уведомление. */
  proposalId?: string;
  /** Сколько часов назад от запуска seed пришло уведомление. */
  hoursAgo: number;
};

const notification = (n: number) => `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const DARK_THEME = demoTaskId(5);
const TRANSFERS_BUG = demoTaskId(6);

export const DEMO_NOTIFICATIONS: DemoNotification[] = [
  {
    id: notification(1),
    recipientId: MEMBER_IDS.nikita,
    type: "task_overdue",
    title: "Задача «Баг с историей переводов» просрочена",
    body: "Срок прошёл, а работа ещё не началась. Исполнитель — Артём.",
    taskId: TRANSFERS_BUG,
    hoursAgo: 8,
  },
  {
    // Перегруз касается человека, а ведёт на задачу, которую предлагаем с него снять.
    id: notification(2),
    recipientId: MEMBER_IDS.nikita,
    type: "member_overload",
    title: "Артём перегружен: 127% нагрузки",
    body: "На нём незакрытых задач на 38 ч при норме 30 ч в неделю.",
    taskId: DARK_THEME,
    hoursAgo: 4,
  },
  {
    id: notification(3),
    recipientId: MEMBER_IDS.nikita,
    type: "assistant_suggestion",
    proposalId: DEMO_PROPOSALS[0].id,
    title: "Ассистент предлагает переназначить «Тёмную тему» с Артёма на Никиту",
    body: "Нагрузка Артёма снизится со 127% до 87%, а у Никиты вырастет с 40% до 80%. Перегруза не будет ни у кого.",
    taskId: DARK_THEME,
    hoursAgo: 3,
  },
];
