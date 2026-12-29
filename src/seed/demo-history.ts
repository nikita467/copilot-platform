import { getWeekStart, shiftIsoDate, toLocalIsoDate } from "@/lib/date";
import type { NewAuditLogRow, NewTask } from "@/seed/repository";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";

/*
 * Выдуманная история «Кварты»: 12 задач, закрытых за шесть прошлых недель. По ней дашборд считает
 * темп команды (ADR 0018). Дни заданы от текущей недели, а не в часах, как остальные события:
 * иначе задачи попадали бы в разные недели в зависимости от дня запуска seed.
 * Срока и RICE у них нет, поэтому в списках они стоят после живых задач.
 */

/** [сколько недель назад, день недели: 0 — понедельник]. */
type WeekDay = readonly [weeksAgo: number, weekday: number];

type HistoryTask = {
  title: string;
  assigneeId: string;
  estimateHours: number;
  started: WeekDay;
  closed: WeekDay;
};

const { nikita, alina, artem, maria, denis } = MEMBER_IDS;

const row = (
  title: string,
  assigneeId: string,
  estimateHours: number,
  started: WeekDay,
  closed: WeekDay,
): HistoryTask => ({ title, assigneeId, estimateHours, started, closed });

// На прошлой неделе всё закрыто в понедельник: это больше семи дней назад, поэтому
// недельный отчёт этих задач не видит.
export const DEMO_HISTORY: HistoryTask[] = [
  row("Вход по отпечатку пальца", artem, 14, [7, 2], [6, 1]),
  row("Иконки разделов", alina, 8, [6, 0], [6, 3]),
  row("Шаблоны платежей", artem, 18, [6, 2], [5, 2]),
  row("Проверка форм перевода", denis, 12, [5, 0], [5, 3]),
  row("Анализ отказов при оплате", maria, 10, [5, 3], [4, 1]),
  row("Тексты ошибок оплаты", alina, 8, [4, 0], [4, 2]),
  row("Лимиты переводов", artem, 16, [4, 2], [3, 1]),
  row("Карта пути клиента", maria, 12, [3, 0], [3, 4]),
  row("Оплата по QR-коду", artem, 20, [3, 2], [2, 2]),
  row("Экран успешной оплаты", alina, 14, [2, 0], [2, 3]),
  row("Проверка выписок", denis, 14, [2, 1], [1, 0]),
  row("Цели на квартал", nikita, 10, [2, 3], [1, 0]),
];

const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_TASK = 101;
const FIRST_EVENT = 201;
const EVENTS_PER_TASK = 3;

const eventId = (n: number) => `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

type WithId<Row> = Row & { id: string };
type HistoryRows = { tasks: WithId<NewTask>[]; events: WithId<NewAuditLogRow>[] };

/** Задачи и события истории для вставки. События: создана за неделю до начала, начата, закрыта. */
export function buildHistoryRows(now: Date): HistoryRows {
  const thisWeek = getWeekStart(toLocalIsoDate(now));
  // Утром в понедельник «неделю назад в 10:00» ещё внутри последних семи дней: сдвигаем раньше.
  const latest = now.getTime() - 7 * DAY_MS - 60_000;
  const toDate = ([weeksAgo, weekday]: WeekDay) => {
    const day = shiftIsoDate(thisWeek, weekday - weeksAgo * 7);
    return new Date(Math.min(new Date(`${day}T10:00:00`).getTime(), latest));
  };

  const rows = DEMO_HISTORY.map(({ started, closed, ...fields }, index) => {
    const id = demoTaskId(FIRST_TASK + index);
    const createdAt = toDate([started[0] + 1, started[1]]);
    const event = (step: number, actorMemberId: string) => ({
      id: eventId(FIRST_EVENT + index * EVENTS_PER_TASK + step),
      actorType: "human" as const,
      actorMemberId,
      entityType: "task" as const,
      entityId: id,
    });
    const events: WithId<NewAuditLogRow>[] = [
      {
        ...event(0, nikita),
        createdAt,
        action: "created",
        before: null,
        after: { ...fields, status: "todo" },
      },
      {
        ...event(1, fields.assigneeId),
        createdAt: toDate(started),
        action: "updated",
        before: { status: "todo" },
        after: { status: "in_progress" },
      },
      {
        ...event(2, fields.assigneeId),
        createdAt: toDate(closed),
        action: "updated",
        before: { status: "in_progress" },
        after: { status: "done" },
      },
    ];
    return { task: { id, ...fields, status: "done" as const, createdAt }, events };
  });
  return { tasks: rows.map(({ task }) => task), events: rows.flatMap(({ events }) => events) };
}
