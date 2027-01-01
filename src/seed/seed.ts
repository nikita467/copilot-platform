import { shiftIsoDate, toLocalIsoDate } from "@/lib/date";
import type { Database } from "@/lib/db/client";
import { NO_REVIEW } from "@/modules/knowledge/entry-review";
import { toTargetColumns } from "@/modules/knowledge/link-target";
import { hashPassword } from "@/modules/auth/password";
import type { NewKnowledgeEntryRow } from "@/modules/knowledge/schema";
import { DEMO_AGENTS } from "@/seed/demo-agents";
import { DEMO_AI_SERVICES, DEMO_SERVICE_RUNS } from "@/seed/demo-ai-services";
import { DEMO_TASKS, DEMO_TEAM, type DemoTask } from "@/seed/demo-data";
import { DEMO_EVENTS, type DemoAuditEvent } from "@/seed/demo-events";
import { buildHistoryRows } from "@/seed/demo-history";
import { DEMO_KNOWLEDGE_ENTRIES, DEMO_KNOWLEDGE_LINKS } from "@/seed/demo-knowledge";
import { DEMO_NOTIFICATIONS } from "@/seed/demo-notifications";
import {
  buildProductMetricRows,
  DEMO_METRIC_DAY_IDS,
  DEMO_METRIC_MONTH_IDS,
} from "@/seed/demo-product-metrics";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";
import { buildRoomRows, ROOM_IDS } from "@/seed/demo-rooms";
import { buildSprintRows, SPRINT_IDS } from "@/seed/demo-sprints";
import { DEMO_USERS } from "@/seed/demo-users";
import {
  deleteDemoRows,
  insertAuditEvents,
  insertKnowledge,
  insertNotifications,
  insertProductMetrics,
  insertProposals,
  insertRooms,
  insertSprints,
  insertTasks,
  upsertAgents,
  upsertAiServices,
  upsertTeamMembers,
  upsertUsers,
  type NewAuditLogRow,
  type NewNotification,
  type NewTask,
  type NewTeamMember,
  type NewUser,
} from "@/seed/repository";

export type SeedResult = {
  users: number;
  members: number;
  tasks: number;
  events: number;
  notifications: number;
  proposals: number;
  agents: number;
  /** Дней с метриками, по всем продуктам вместе. */
  metricDays: number;
  aiServices: number;
  knowledgeEntries: number;
  knowledgeLinks: number;
  rooms: number;
  sprints: number;
};

const HOUR_MS = 60 * 60 * 1000;

function toTaskRow(task: DemoTask, today: string): NewTask {
  return {
    id: task.id,
    title: task.title,
    assigneeId: task.assigneeId,
    estimateHours: task.estimateHours,
    status: task.status,
    dueDate: shiftIsoDate(today, task.dueInDays),
    riceReach: task.rice?.reach ?? null,
    riceImpact: task.rice?.impact ?? null,
    riceConfidence: task.rice?.confidence ?? null,
    riceEffort: task.rice?.effort ?? null,
  };
}

/** Строки задач для вставки: сроки отсчитываются от `today` (YYYY-MM-DD). */
export function buildTaskRows(today: string): NewTask[] {
  return DEMO_TASKS.map((task) => toTaskRow(task, today));
}

/** Строки демо-событий: время отсчитывается от `now`. */
export function buildEventRows(
  now: Date,
  events: DemoAuditEvent[] = DEMO_EVENTS,
): NewAuditLogRow[] {
  return events.map(({ hoursAgo, ...event }) => ({
    ...event,
    createdAt: new Date(now.getTime() - hoursAgo * HOUR_MS),
  }));
}

/** Строки демо-уведомлений: непрочитанные, время отсчитывается от `now`. */
export function buildNotificationRows(now: Date): NewNotification[] {
  return DEMO_NOTIFICATIONS.map(({ hoursAgo, ...notification }) => ({
    ...notification,
    isRead: false,
    createdAt: new Date(now.getTime() - hoursAgo * HOUR_MS),
  }));
}

/** Строки записей базы знаний: время отсчитывается от `now`. */
export function buildKnowledgeRows(now: Date): NewKnowledgeEntryRow[] {
  const ago = (hours: number) => new Date(now.getTime() - hours * HOUR_MS);
  return DEMO_KNOWLEDGE_ENTRIES.map(({ hoursAgo, review, ...entry }) => {
    const createdAt = ago(hoursAgo);
    if (!review) return { ...entry, ...NO_REVIEW, createdAt, updatedAt: createdAt };
    const reviewedAt = ago(review.hoursAgo);
    return { ...entry, createdAt, updatedAt: reviewedAt, reviewedAt, reviewedById: review.byId };
  });
}

/** Строки демо-пользователей: у каждого свой хеш (своя соль) одного общего пароля. */
export async function buildUserRows(
  password: string,
  hash: (password: string) => Promise<string> = hashPassword,
): Promise<NewUser[]> {
  return Promise.all(
    DEMO_USERS.map(async ({ id, name, email, appRole }) => ({
      id,
      name,
      email,
      appRole,
      passwordHash: await hash(password),
    })),
  );
}

/** Участники команды со ссылкой на своего демо-пользователя. */
export function buildMemberRows(): NewTeamMember[] {
  const userIdByMember = new Map(DEMO_USERS.map((user) => [user.memberId, user.id]));
  return DEMO_TEAM.map((member) => ({ ...member, userId: userIdByMember.get(member.id) ?? null }));
}

export type SeedOptions = {
  /** Общий пароль демо-пользователей (DEMO_PASSWORD). В базу попадает только хеш. */
  demoPassword: string;
  /** Как хешировать; тесты подставляют дешёвые параметры scrypt, чтобы не ждать. */
  hash?: (password: string) => Promise<string>;
};

/**
 * Загружает демо-проект «Кварта»: пользователей, команду, агентов, задачи, события журнала, уведомления, базу знаний, комнаты и спринты. Повторный запуск не создаёт
 * дублей: прошлые демо-задачи, события, уведомления, предложения, записи базы знаний, их связи, демо-комнаты и демо-спринты удаляются (по постоянным id) и вставляются заново,
 * а демо-пользователи, участники, агенты и AI-сервисы обновляются на месте — на них могут ссылаться записи, созданные в приложении.
 * Всё в одной транзакции: при ошибке база остаётся как была. Чужие записи не трогаются.
 */
export async function seedDemoData(
  db: Database,
  now: Date,
  { demoPassword, hash }: SeedOptions,
): Promise<SeedResult> {
  // Хешируем до транзакции: scrypt нарочно медленный, а транзакцию лучше не держать открытой.
  const userRows = await buildUserRows(demoPassword, hash);
  const memberRows = buildMemberRows();
  const history = buildHistoryRows(now);
  const taskRows = [...buildTaskRows(toLocalIsoDate(now)), ...history.tasks];
  const metricRows = buildProductMetricRows(now);
  const eventRows = [
    ...buildEventRows(now, [...DEMO_EVENTS, ...DEMO_SERVICE_RUNS]),
    ...history.events,
  ];
  const notificationRows = buildNotificationRows(now);
  const roomRows = buildRoomRows(now);
  const sprintRows = buildSprintRows(now);

  await db.transaction(async (tx) => {
    await deleteDemoRows(tx, {
      eventIds: [...DEMO_EVENTS, ...DEMO_SERVICE_RUNS, ...history.events].map(({ id }) => id),
      proposalIds: DEMO_PROPOSALS.map((proposal) => proposal.id),
      agentIds: DEMO_AGENTS.map((agent) => agent.id),
      metricDayIds: DEMO_METRIC_DAY_IDS,
      metricMonthIds: DEMO_METRIC_MONTH_IDS,
      knowledgeEntryIds: DEMO_KNOWLEDGE_ENTRIES.map((entry) => entry.id),
      taskIds: [...DEMO_TASKS, ...history.tasks].map(({ id }) => id),
      notificationIds: DEMO_NOTIFICATIONS.map((notification) => notification.id),
      roomIds: Object.values(ROOM_IDS),
      sprintIds: Object.values(SPRINT_IDS),
    });
    await upsertUsers(tx, userRows);
    await upsertTeamMembers(tx, memberRows);
    await upsertAgents(tx, DEMO_AGENTS);
    await upsertAiServices(tx, DEMO_AI_SERVICES);
    await insertTasks(tx, taskRows);
    await insertAuditEvents(tx, eventRows);
    await insertProductMetrics(tx, metricRows.days, metricRows.audience);
    await insertProposals(tx, DEMO_PROPOSALS);
    await insertNotifications(tx, notificationRows);
    await insertKnowledge(
      tx,
      buildKnowledgeRows(now),
      DEMO_KNOWLEDGE_LINKS.map(({ target, ...link }) => ({ ...link, ...toTargetColumns(target) })),
    );
    await insertRooms(tx, roomRows);
    await insertSprints(tx, sprintRows);
  });

  return {
    users: userRows.length,
    members: memberRows.length,
    tasks: taskRows.length,
    events: eventRows.length,
    notifications: notificationRows.length,
    proposals: DEMO_PROPOSALS.length,
    agents: DEMO_AGENTS.length,
    metricDays: metricRows.days.length,
    aiServices: DEMO_AI_SERVICES.length,
    knowledgeEntries: DEMO_KNOWLEDGE_ENTRIES.length,
    knowledgeLinks: DEMO_KNOWLEDGE_LINKS.length,
    rooms: roomRows.rooms.length,
    sprints: sprintRows.sprints.length,
  };
}
