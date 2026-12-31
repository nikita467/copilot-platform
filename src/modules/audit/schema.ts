import { sql } from "drizzle-orm";
import { check, index, jsonb, pgEnum, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";

import { agents } from "@/modules/agents/schema";
import { teamMembers } from "@/modules/team/schema";

/** Кто автор события: человек сам или ассистент (по подтверждению человека). */
export const auditActorType = pgEnum("audit_actor_type", ["human", "assistant"]);
export const auditAction = pgEnum("audit_action", ["created", "updated", "deleted", "run"]);
export const auditEntityType = pgEnum("audit_entity_type", [
  "task",
  "team_member",
  "notification",
  "assistant_proposal",
  "agent",
  "ai_service",
  "knowledge_entry",
  "knowledge_link",
  "room",
  "room_agenda_item",
  "room_vote",
  "room_retro_card",
  "room_outcome",
  "user",
  "report",
  "sprint",
  "sprint_task",
]);

/** Поля записи до или после изменения. Хранятся только те, что изменились. */
export type AuditFields = Record<string, unknown>;

/**
 * Журнал изменений. Записи только добавляются: не меняются и не удаляются.
 * Поэтому здесь нет updated_at и deleted_at — исключение из общего правила (ADR 0002).
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    actorType: auditActorType("actor_type").notNull(),
    // Человек, который сделал изменение сам или подтвердил действие ассистента.
    actorMemberId: uuid("actor_member_id")
      .notNull()
      .references(() => teamMembers.id),
    // Агент, который предложил действие. Есть только у событий ассистента, и то не у всех.
    agentId: uuid("agent_id").references(() => agents.id),
    action: auditAction("action").notNull(),
    entityType: auditEntityType("entity_type").notNull(),
    // Без внешнего ключа: указывает на записи разных таблиц и должен пережить их удаление.
    entityId: uuid("entity_id").notNull(),
    before: jsonb("before").$type<AuditFields>(),
    after: jsonb("after").$type<AuditFields>(),
  },
  (table) => [
    index("audit_log_created_at_idx").on(table.createdAt.desc()),
    index("audit_log_entity_idx").on(table.entityType, table.entityId),
    index("audit_log_agent_idx").on(table.agentId, table.createdAt.desc()),
    check(
      "audit_log_agent_only_for_assistant",
      sql`${table.agentId} is null or ${table.actorType} = 'assistant'`,
    ),
    // "run" сравниваем как текст: новое значение enum нельзя использовать в той же транзакции,
    // где его добавили, а миграции накатываются одной транзакцией.
    check(
      "audit_log_before_after_match_action",
      sql`(${table.action} = 'created' and ${table.before} is null and ${table.after} is not null)
        or (${table.action} = 'updated' and ${table.before} is not null and ${table.after} is not null)
        or (${table.action} = 'deleted' and ${table.before} is not null and ${table.after} is null)
        or (${table.action}::text = 'run' and ${table.before} is null and ${table.after} is not null)`,
    ),
  ],
);

export type AuditLogRow = typeof auditLog.$inferSelect;
export type NewAuditLogRow = typeof auditLog.$inferInsert;
