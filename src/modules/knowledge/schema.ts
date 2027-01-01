import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import { agents } from "@/modules/agents/schema";
import {
  CASE_FIELD_MAX_LENGTH,
  ENTRY_BODY_MAX_LENGTH,
  ENTRY_TITLE_MAX_LENGTH,
  KNOWLEDGE_ENTRY_TYPES,
  KNOWLEDGE_LINK_TYPES,
} from "@/modules/knowledge/types";
import { metricProduct, monitoredMetric } from "@/modules/metrics/schema";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

export const knowledgeEntryType = pgEnum("knowledge_entry_type", KNOWLEDGE_ENTRY_TYPES);
export const knowledgeLinkType = pgEnum("knowledge_link_type", KNOWLEDGE_LINK_TYPES);

/**
 * Записи базы знаний (ADR 0007). Текст обычный, без разметки. У разбора (ADR 0025) вместо `body`
 * заполнены `problem` и, когда станет известно, `actions` и `result`.
 */
export const knowledgeEntries = pgTable(
  "knowledge_entries",
  {
    ...baseColumns,
    title: text("title").notNull(),
    type: knowledgeEntryType("type").notNull(),
    body: text("body"),
    problem: text("problem"),
    actions: text("actions"),
    result: text("result"),
    authorId: uuid("author_id")
      .notNull()
      .references(() => teamMembers.id),
    // «Проверено» (ADR 0026): любая правка записи снимает отметку.
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedById: uuid("reviewed_by_id").references(() => teamMembers.id),
    // Какую аномалию разбирали (ADR 0021). У остальных записей пусто.
    anomalyProduct: metricProduct("anomaly_product"),
    anomalyMetric: monitoredMetric("anomaly_metric"),
    anomalyDay: date("anomaly_day"),
  },
  (table) => [
    index("knowledge_entries_type_idx").on(table.type),
    // У аномалии один разбор. Записи без аномалии друг другу не мешают: null не равен null.
    uniqueIndex("knowledge_entries_anomaly_unique")
      .on(table.anomalyProduct, table.anomalyMetric, table.anomalyDay)
      .where(sql`${table.deletedAt} is null`),
    check(
      "knowledge_entries_anomaly_complete",
      sql`num_nonnulls(${table.anomalyProduct}, ${table.anomalyMetric}, ${table.anomalyDay}) = 0
        or (num_nonnulls(${table.anomalyProduct}, ${table.anomalyMetric}, ${table.anomalyDay}) = 3
          and ${table.type}::text = 'case')`,
    ),
    check(
      "knowledge_entries_title_length",
      sql`char_length(${table.title}) between 1 and ${sql.raw(String(ENTRY_TITLE_MAX_LENGTH))}`,
    ),
    check(
      "knowledge_entries_body_length",
      sql`char_length(${table.body}) between 1 and ${sql.raw(String(ENTRY_BODY_MAX_LENGTH))}`,
    ),
    // Пустое поле — null, а не пустая строка; проверка длины null пропускает.
    check(
      "knowledge_entries_case_length",
      sql`char_length(${table.problem}) between 1 and ${sql.raw(String(CASE_FIELD_MAX_LENGTH))}
        and char_length(${table.actions}) between 1 and ${sql.raw(String(CASE_FIELD_MAX_LENGTH))}
        and char_length(${table.result}) between 1 and ${sql.raw(String(CASE_FIELD_MAX_LENGTH))}`,
    ),
    // "case" сравниваем как текст: новое значение enum нельзя использовать в той же транзакции,
    // где его добавили, а миграции накатываются одной транзакцией.
    check(
      "knowledge_entries_content_matches_type",
      sql`case when ${table.type}::text = 'case'
        then ${table.body} is null and ${table.problem} is not null
        else ${table.body} is not null
          and num_nonnulls(${table.problem}, ${table.actions}, ${table.result}) = 0
        end`,
    ),
    check(
      "knowledge_entries_review_complete",
      sql`num_nonnulls(${table.reviewedAt}, ${table.reviewedById}) in (0, 2)`,
    ),
    // У разбора проверяют всё целиком, поэтому пустых полей быть не должно.
    check(
      "knowledge_entries_reviewed_case_filled",
      sql`${table.reviewedAt} is null or ${table.type}::text <> 'case'
        or num_nonnulls(${table.actions}, ${table.result}) = 2`,
    ),
  ],
);

/**
 * Связи: откуда (всегда запись), куда (запись, задача или агент) и тип.
 * На каждый вид цели своя колонка, чтобы работали внешние ключи; заполнена ровно одна.
 */
export const knowledgeLinks = pgTable(
  "knowledge_links",
  {
    ...baseColumns,
    type: knowledgeLinkType("type").notNull(),
    sourceEntryId: uuid("source_entry_id")
      .notNull()
      .references(() => knowledgeEntries.id),
    targetEntryId: uuid("target_entry_id").references(() => knowledgeEntries.id),
    targetTaskId: uuid("target_task_id").references(() => tasks.id),
    targetAgentId: uuid("target_agent_id").references(() => agents.id),
  },
  (table) => [
    // Направление не важно: «А — Б» и «Б — А» с одним типом считаются дублем.
    uniqueIndex("knowledge_links_entry_unique")
      .on(
        sql`least(${table.sourceEntryId}, ${table.targetEntryId})`,
        sql`greatest(${table.sourceEntryId}, ${table.targetEntryId})`,
        table.type,
      )
      .where(sql`${table.deletedAt} is null and ${table.targetEntryId} is not null`),
    // Пустая цель уникальности не мешает: в PostgreSQL null не равен null.
    uniqueIndex("knowledge_links_task_unique")
      .on(table.sourceEntryId, table.targetTaskId, table.type)
      .where(sql`${table.deletedAt} is null`),
    uniqueIndex("knowledge_links_agent_unique")
      .on(table.sourceEntryId, table.targetAgentId, table.type)
      .where(sql`${table.deletedAt} is null`),
    index("knowledge_links_target_entry_idx").on(table.targetEntryId),
    index("knowledge_links_target_task_idx").on(table.targetTaskId),
    index("knowledge_links_target_agent_idx").on(table.targetAgentId),
    check(
      "knowledge_links_one_target",
      sql`num_nonnulls(${table.targetEntryId}, ${table.targetTaskId}, ${table.targetAgentId}) = 1`,
    ),
    check("knowledge_links_not_self", sql`${table.sourceEntryId} <> ${table.targetEntryId}`),
  ],
);

export type KnowledgeEntryRow = typeof knowledgeEntries.$inferSelect;
export type NewKnowledgeEntryRow = typeof knowledgeEntries.$inferInsert;
export type KnowledgeLinkRow = typeof knowledgeLinks.$inferSelect;
export type NewKnowledgeLinkRow = typeof knowledgeLinks.$inferInsert;
