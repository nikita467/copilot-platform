import type { AuditEventInput } from "@/modules/audit/types";
import { AGENT_IDS } from "@/seed/demo-agents";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";

/*
 * Демо-события журнала «Кварты». Задачи в seed уже в конечном состоянии,
 * а события рассказывают, как они туда пришли. У событий ассистента указан человек,
 * который подтвердил действие (actorMemberId).
 */

export type DemoAuditEvent = AuditEventInput & {
  id: string;
  /** Сколько часов назад от запуска seed произошло событие. */
  hoursAgo: number;
};

const event = (n: number) => `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Исполнитель взял задачу в работу. */
const started = (
  n: number,
  entityId: string,
  actorMemberId: string,
  hoursAgo: number,
): DemoAuditEvent => ({
  id: event(n),
  hoursAgo,
  actorType: "human",
  actorMemberId,
  action: "updated",
  entityType: "task",
  entityId,
  before: { status: "todo" },
  after: { status: "in_progress" },
});

export const DEMO_EVENTS: DemoAuditEvent[] = [
  {
    // Никита создал задачу «План релиза 2.0».
    id: event(1),
    hoursAgo: 72,
    actorType: "human",
    actorMemberId: MEMBER_IDS.nikita,
    action: "created",
    entityType: "task",
    entityId: demoTaskId(9),
    before: null,
    after: { title: "План релиза 2.0", assigneeId: MEMBER_IDS.nikita, estimateHours: 12 },
  },
  {
    // Ассистент создал задачу «Отчёт по конверсии», подтвердила Мария.
    id: event(2),
    hoursAgo: 50,
    actorType: "assistant",
    actorMemberId: MEMBER_IDS.maria,
    agentId: AGENT_IDS.reporter,
    action: "created",
    entityType: "task",
    entityId: demoTaskId(2),
    before: null,
    after: { title: "Отчёт по конверсии", assigneeId: MEMBER_IDS.maria, estimateHours: 8 },
  },
  {
    // Артём перенёс «Push-уведомления» в работу.
    id: event(3),
    hoursAgo: 48,
    actorType: "human",
    actorMemberId: MEMBER_IDS.artem,
    action: "updated",
    entityType: "task",
    entityId: demoTaskId(4),
    before: { status: "todo" },
    after: { status: "in_progress" },
  },
  {
    // Денис закрыл «Обновить подсказки».
    id: event(4),
    hoursAgo: 46,
    actorType: "human",
    actorMemberId: MEMBER_IDS.denis,
    action: "updated",
    entityType: "task",
    entityId: demoTaskId(10),
    before: { status: "review" },
    after: { status: "done" },
  },
  {
    // Ассистент переназначил «Тёмную тему» с Алины на Артёма, подтвердил Никита.
    id: event(5),
    hoursAgo: 24,
    actorType: "assistant",
    actorMemberId: MEMBER_IDS.nikita,
    agentId: AGENT_IDS.planner,
    action: "updated",
    entityType: "task",
    entityId: demoTaskId(5),
    before: { assigneeId: MEMBER_IDS.alina },
    after: { assigneeId: MEMBER_IDS.artem },
  },
  {
    // Алина изменила оценку «Упростить экран оплаты»: 8 → 12 ч.
    id: event(6),
    hoursAgo: 6,
    actorType: "human",
    actorMemberId: MEMBER_IDS.alina,
    action: "updated",
    entityType: "task",
    entityId: demoTaskId(1),
    before: { estimateHours: 8 },
    after: { estimateHours: 12 },
  },
  {
    // Артём отправил «Push-уведомления» на ревью.
    id: event(7),
    hoursAgo: 5,
    actorType: "human",
    actorMemberId: MEMBER_IDS.artem,
    action: "updated",
    entityType: "task",
    entityId: demoTaskId(4),
    before: { status: "in_progress" },
    after: { status: "review" },
  },
  {
    // «Аналитик метрик» создал задачу «Упростить экран оплаты», подтвердил Никита.
    // 200 часов: старше недели, чтобы не попасть в недельный отчёт ассистента.
    id: event(8),
    hoursAgo: 200,
    actorType: "assistant",
    actorMemberId: MEMBER_IDS.nikita,
    agentId: AGENT_IDS.analyst,
    action: "created",
    entityType: "task",
    entityId: demoTaskId(1),
    before: null,
    after: { title: "Упростить экран оплаты", assigneeId: MEMBER_IDS.alina, estimateHours: 8 },
  },
  // Когда начали текущие задачи: без этого вкладка «По дням» показала бы работу с первого дня
  // спринта. Время подобрано так, чтобы темп команды и недельный отчёт не изменились.
  // Регресс начат больше недели назад: иначе он попал бы в «изменённые» в отчёте ассистента.
  started(9, demoTaskId(8), MEMBER_IDS.denis, 190),
  started(10, demoTaskId(1), MEMBER_IDS.alina, 148),
  started(11, demoTaskId(9), MEMBER_IDS.nikita, 66),
  started(12, demoTaskId(2), MEMBER_IDS.maria, 44),
  // Денис отдал «Обновить подсказки» на ревью. Без «В работе»: иначе в начале недели, когда
  // закрытие попадает в прошлую, эта задача меняла бы cycle time.
  { ...started(13, demoTaskId(10), MEMBER_IDS.denis, 52), after: { status: "review" } },
];
