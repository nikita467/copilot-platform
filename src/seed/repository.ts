import { and, eq, inArray, like, or, sql } from "drizzle-orm";

import type { DbTransaction } from "@/lib/db/client";
import { agents } from "@/modules/agents/schema";
import { aiServices, type NewAiServiceRow } from "@/modules/ai-services/schema";
import { auditLog, type NewAuditLogRow } from "@/modules/audit/schema";
import {
  knowledgeEntries,
  knowledgeLinks,
  type NewKnowledgeEntryRow,
  type NewKnowledgeLinkRow,
} from "@/modules/knowledge/schema";
import {
  productDailyStats,
  productMonthlyAudience,
  type NewProductDailyStats,
  type NewProductMonthlyAudience,
} from "@/modules/metrics/schema";
import { notifications } from "@/modules/notifications/schema";
import { assistantProposals, type NewProposalRow } from "@/modules/proposals/schema";
import {
  roomAgendaItems,
  roomOutcomes,
  roomParticipants,
  roomRetroCards,
  rooms,
  roomVotes,
} from "@/modules/rooms/schema";
import { sprints, sprintTasks } from "@/modules/sprints/schema";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";
import { users } from "@/modules/users/schema";
import type { NewAgent } from "@/seed/demo-agents";
import type { DemoRoomRows } from "@/seed/demo-rooms";
import type { DemoSprintRows } from "@/seed/demo-sprints";

// Запросы только для seed. Здесь записи удаляются по-настоящему, а не помечаются deleted_at,
// и даже записи журнала: правила «не удаляем» и «журнал не меняется» — для рабочих данных,
// а демо-данные — инструмент разработки. Поэтому эти функции не лежат в репозиториях разделов:
// приложение не должно их вызывать.

export type NewTeamMember = typeof teamMembers.$inferInsert;
export type NewTask = typeof tasks.$inferInsert;
export type NewUser = typeof users.$inferInsert;
export type NewNotification = typeof notifications.$inferInsert;
export type { NewAuditLogRow };

/**
 * Удаляет демо-события, демо-уведомления и демо-задачи по их постоянным id.
 * Вместе с ними — и другие уведомления, предложения, пункты комнат, строки спринтов и связи базы знаний с демо-задачами и демо-записями:
 * иначе внешний ключ не даст их удалить. Сами записи, созданные в приложении, остаются.
 * Участников не удаляем: на них могут ссылаться задачи и события, созданные в приложении,
 * а журнал по правилам не удаляется. Участников обновляет upsertTeamMembers.
 */
export async function deleteDemoRows(
  tx: DbTransaction,
  ids: {
    agentIds: string[];
    eventIds: string[];
    knowledgeEntryIds: string[];
    metricDayIds: string[];
    metricMonthIds: string[];
    taskIds: string[];
    notificationIds: string[];
    proposalIds: string[];
    roomIds: string[];
    sprintIds: string[];
  },
): Promise<void> {
  await deleteDemoRooms(tx, ids.roomIds, ids.taskIds);
  await deleteDemoSprints(tx, ids.sprintIds, ids.taskIds);
  await tx.delete(auditLog).where(
    or(
      inArray(auditLog.id, ids.eventIds),
      // Паузы демо-агентов: seed снова включает агентов, и старые события спорили бы со статусом.
      and(eq(auditLog.entityType, "agent"), inArray(auditLog.entityId, ids.agentIds)),
      // То же с демо-спринтами: seed возвращает им прежние даты и снова открывает текущий.
      and(eq(auditLog.entityType, "sprint"), inArray(auditLog.entityId, ids.sprintIds)),
    ),
  );
  const demoProposals = or(
    inArray(assistantProposals.id, ids.proposalIds),
    inArray(assistantProposals.taskId, ids.taskIds),
  );
  const demoProposalIds = tx
    .select({ id: assistantProposals.id })
    .from(assistantProposals)
    .where(demoProposals);
  await tx.delete(notifications).where(
    or(
      inArray(notifications.id, ids.notificationIds),
      inArray(notifications.taskId, ids.taskIds),
      inArray(notifications.proposalId, demoProposalIds),
      // Уведомления о падении прошлой проверки: чтобы демо можно было показать заново.
      like(notifications.dedupeKey, "metric_drop:%"),
    ),
  );
  await tx.delete(assistantProposals).where(demoProposals);
  await tx.delete(productDailyStats).where(inArray(productDailyStats.id, ids.metricDayIds));
  await tx
    .delete(productMonthlyAudience)
    .where(inArray(productMonthlyAudience.id, ids.metricMonthIds));
  await tx
    .delete(knowledgeLinks)
    .where(
      or(
        inArray(knowledgeLinks.sourceEntryId, ids.knowledgeEntryIds),
        inArray(knowledgeLinks.targetEntryId, ids.knowledgeEntryIds),
        inArray(knowledgeLinks.targetTaskId, ids.taskIds),
      ),
    );
  await tx.delete(knowledgeEntries).where(inArray(knowledgeEntries.id, ids.knowledgeEntryIds));
  await tx.delete(tasks).where(inArray(tasks.id, ids.taskIds));
}

/**
 * Удаляет демо-комнаты целиком, а из комнат, созданных в приложении, — только пункты
 * с демо-задачами и голоса за них: иначе внешний ключ не даст заменить задачи.
 */
async function deleteDemoRooms(tx: DbTransaction, roomIds: string[], taskIds: string[]) {
  const demoItems = or(
    inArray(roomAgendaItems.roomId, roomIds),
    inArray(roomAgendaItems.taskId, taskIds),
  );
  const demoItemIds = tx.select({ id: roomAgendaItems.id }).from(roomAgendaItems).where(demoItems);
  // Связь «итог → задача или запись» убираем, а сами задачи и записи из приложения остаются.
  await tx
    .delete(roomOutcomes)
    .where(
      or(inArray(roomOutcomes.roomId, roomIds), inArray(roomOutcomes.agendaItemId, demoItemIds)),
    );
  await tx.delete(roomVotes).where(inArray(roomVotes.agendaItemId, demoItemIds));
  await tx.delete(roomAgendaItems).where(demoItems);
  await tx.delete(roomRetroCards).where(inArray(roomRetroCards.roomId, roomIds));
  await tx.delete(roomParticipants).where(inArray(roomParticipants.roomId, roomIds));
  await tx.delete(rooms).where(inArray(rooms.id, roomIds));
}

/** Удаляет демо-спринты целиком, а из спринтов, созданных в приложении, — только демо-задачи. */
async function deleteDemoSprints(tx: DbTransaction, sprintIds: string[], taskIds: string[]) {
  await tx
    .delete(sprintTasks)
    .where(or(inArray(sprintTasks.sprintId, sprintIds), inArray(sprintTasks.taskId, taskIds)));
  await tx.delete(sprints).where(inArray(sprints.id, sprintIds));
}

export async function insertSprints(tx: DbTransaction, rows: DemoSprintRows): Promise<void> {
  await tx.insert(sprints).values(rows.sprints);
  await tx.insert(sprintTasks).values(rows.tasks);
}

export async function insertRooms(tx: DbTransaction, rows: DemoRoomRows): Promise<void> {
  await tx.insert(rooms).values(rows.rooms);
  await tx.insert(roomParticipants).values(rows.participants);
  await tx.insert(roomAgendaItems).values(rows.agendaItems);
  await tx.insert(roomVotes).values(rows.votes);
  await tx.insert(roomRetroCards).values(rows.retroCards);
}

/**
 * Вставляет участников, а если участник с таким id уже есть — возвращает ему демо-значения
 * и снимает пометку «удалён». Так повторный seed работает, даже когда на участников уже ссылаются.
 */
export async function upsertTeamMembers(tx: DbTransaction, rows: NewTeamMember[]): Promise<void> {
  await tx
    .insert(teamMembers)
    .values(rows)
    .onConflictDoUpdate({
      target: teamMembers.id,
      set: {
        fullName: sql`excluded.full_name`,
        role: sql`excluded.role`,
        weeklyCapacityHours: sql`excluded.weekly_capacity_hours`,
        userId: sql`excluded.user_id`,
        deletedAt: null,
        updatedAt: new Date(),
      },
    });
}

/**
 * Демо-пользователей тоже обновляем на месте: на них ссылаются участники команды.
 * Роль и хеш пароля перезаписываются — так новый DEMO_PASSWORD действует после повторного seed.
 */
export async function upsertUsers(tx: DbTransaction, rows: NewUser[]): Promise<void> {
  await tx
    .insert(users)
    .values(rows)
    .onConflictDoUpdate({
      target: users.id,
      set: {
        email: sql`excluded.email`,
        name: sql`excluded.name`,
        appRole: sql`excluded.app_role`,
        passwordHash: sql`excluded.password_hash`,
        deletedAt: null,
        updatedAt: new Date(),
      },
    });
}

/** Как и участников, агентов обновляем на месте: на них ссылается журнал. Все снова включены. */
export async function upsertAgents(tx: DbTransaction, rows: NewAgent[]): Promise<void> {
  await tx
    .insert(agents)
    .values(rows)
    .onConflictDoUpdate({
      target: agents.id,
      set: {
        key: sql`excluded.key`,
        name: sql`excluded.name`,
        role: sql`excluded.role`,
        capabilities: sql`excluded.capabilities`,
        status: sql`excluded.status`,
        deletedAt: null,
        updatedAt: new Date(),
      },
    });
}

/** AI-сервисы тоже обновляем на месте: запуски из приложения и их счётчик сохраняются. */
export async function upsertAiServices(tx: DbTransaction, rows: NewAiServiceRow[]): Promise<void> {
  await tx
    .insert(aiServices)
    .values(rows)
    .onConflictDoUpdate({
      target: aiServices.id,
      set: {
        key: sql`excluded.key`,
        name: sql`excluded.name`,
        description: sql`excluded.description`,
        category: sql`excluded.category`,
        inputDescription: sql`excluded.input_description`,
        outputDescription: sql`excluded.output_description`,
        examples: sql`excluded.examples`,
        status: sql`excluded.status`,
        disabledReason: sql`excluded.disabled_reason`,
        deletedAt: null,
        updatedAt: new Date(),
      },
    });
}

export async function insertTasks(tx: DbTransaction, rows: NewTask[]): Promise<void> {
  await tx.insert(tasks).values(rows);
}

/** Вставляет демо-события с заданным временем — поэтому не через сервис журнала. */
export async function insertAuditEvents(tx: DbTransaction, rows: NewAuditLogRow[]): Promise<void> {
  await tx.insert(auditLog).values(rows);
}

export async function insertNotifications(
  tx: DbTransaction,
  rows: NewNotification[],
): Promise<void> {
  await tx.insert(notifications).values(rows);
}

export async function insertProposals(tx: DbTransaction, rows: NewProposalRow[]): Promise<void> {
  await tx.insert(assistantProposals).values(rows);
}

export async function insertProductMetrics(
  tx: DbTransaction,
  days: NewProductDailyStats[],
  audience: NewProductMonthlyAudience[],
): Promise<void> {
  await tx.insert(productDailyStats).values(days);
  await tx.insert(productMonthlyAudience).values(audience);
}

export async function insertKnowledge(
  tx: DbTransaction,
  entries: NewKnowledgeEntryRow[],
  links: NewKnowledgeLinkRow[],
): Promise<void> {
  await tx.insert(knowledgeEntries).values(entries);
  await tx.insert(knowledgeLinks).values(links);
}
