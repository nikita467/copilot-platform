import type { TaskStatus } from "@/modules/tasks/task-status";
import type { teamRole } from "@/modules/team/schema";

/*
 * Демо-проект «Кварта» — вымышленное мобильное приложение для платежей.
 * Данные фиксированные: на них видны перегруз Артёма (127%), просроченный баг и приоритеты RICE.
 * Постоянные uuid нужны, чтобы seed находил «свои» записи и при повторном запуске заменял только их.
 */

type TeamRole = (typeof teamRole.enumValues)[number];

export type DemoMember = {
  id: string;
  fullName: string;
  role: TeamRole;
  weeklyCapacityHours: number;
};

export type DemoTask = {
  id: string;
  title: string;
  assigneeId: string;
  estimateHours: number;
  status: TaskStatus;
  /** Срок относительно дня запуска seed: −3 — три дня назад. */
  dueInDays: number;
  /** Оценка RICE; confidence в процентах, effort в человеко-неделях. */
  rice?: { reach: number; impact: number; confidence: number; effort: number };
};

const WEEKLY_CAPACITY_HOURS = 30;

const member = (n: number) => `a0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const task = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** id демо-задачи по её номеру в списке (1–11). */
export const demoTaskId = task;

export const MEMBER_IDS = {
  nikita: member(1),
  alina: member(2),
  artem: member(3),
  maria: member(4),
  denis: member(5),
} as const;

const capacity = { weeklyCapacityHours: WEEKLY_CAPACITY_HOURS };

// Никита — владелец продукта: в enum ролей это product_manager.
export const DEMO_TEAM: DemoMember[] = [
  { id: MEMBER_IDS.nikita, fullName: "Никита", role: "product_manager", ...capacity },
  { id: MEMBER_IDS.alina, fullName: "Алина", role: "designer", ...capacity },
  { id: MEMBER_IDS.artem, fullName: "Артём", role: "developer", ...capacity },
  { id: MEMBER_IDS.maria, fullName: "Мария", role: "analyst", ...capacity },
  { id: MEMBER_IDS.denis, fullName: "Денис", role: "qa", ...capacity },
];

export const DEMO_TASKS: DemoTask[] = [
  {
    id: task(1),
    title: "Упростить экран оплаты",
    assigneeId: MEMBER_IDS.alina,
    estimateHours: 12,
    status: "in_progress",
    dueInDays: 5,
    rice: { reach: 1600, impact: 2, confidence: 80, effort: 0.3 },
  },
  {
    id: task(2),
    title: "Отчёт по конверсии",
    assigneeId: MEMBER_IDS.maria,
    estimateHours: 8,
    status: "in_progress",
    dueInDays: 3,
  },
  {
    id: task(3),
    title: "Новый онбординг",
    assigneeId: MEMBER_IDS.alina,
    estimateHours: 10,
    status: "todo",
    dueInDays: 12,
    rice: { reach: 2000, impact: 2, confidence: 80, effort: 1 },
  },
  {
    id: task(4),
    title: "Push-уведомления",
    assigneeId: MEMBER_IDS.artem,
    estimateHours: 14,
    status: "review",
    dueInDays: 2,
  },
  {
    id: task(5),
    title: "Тёмная тема",
    assigneeId: MEMBER_IDS.artem,
    estimateHours: 12,
    status: "todo",
    dueInDays: 19,
    rice: { reach: 4000, impact: 0.5, confidence: 50, effort: 1 },
  },
  {
    // Срок прошёл, а задача не готова — на экране будет «Просрочено». В базе статус todo.
    id: task(6),
    title: "Баг с историей переводов",
    assigneeId: MEMBER_IDS.artem,
    estimateHours: 12,
    status: "todo",
    dueInDays: -3,
    rice: { reach: 2000, impact: 1, confidence: 100, effort: 0.3 },
  },
  {
    id: task(7),
    title: "Опрос пользователей",
    assigneeId: MEMBER_IDS.maria,
    estimateHours: 6,
    status: "todo",
    dueInDays: 10,
    rice: { reach: 1250, impact: 0.5, confidence: 80, effort: 1.5 },
  },
  {
    id: task(8),
    title: "Регресс-тестирование платежей",
    // 20 ч: с ещё одной задачей Денис был бы перегружен, поэтому ассистент предлагает Никиту.
    assigneeId: MEMBER_IDS.denis,
    estimateHours: 20,
    status: "in_progress",
    dueInDays: 4,
  },
  {
    id: task(9),
    title: "План релиза 2.0",
    assigneeId: MEMBER_IDS.nikita,
    estimateHours: 12,
    status: "in_progress",
    dueInDays: 7,
  },
  {
    id: task(10),
    title: "Обновить подсказки",
    assigneeId: MEMBER_IDS.denis,
    estimateHours: 4,
    status: "done",
    dueInDays: -2,
  },
  {
    id: task(11),
    title: "Сравнить конкурентов",
    assigneeId: MEMBER_IDS.nikita,
    estimateHours: 6,
    status: "done",
    dueInDays: -5,
  },
];
