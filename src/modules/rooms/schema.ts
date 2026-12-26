import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import {
  DECISION_HOURS_MAX,
  DECISION_MAX_LENGTH,
  RETRO_CARD_MAX_LENGTH,
  RETRO_COLUMNS,
  ROOM_OUTCOME_KINDS,
  ROOM_STATUSES,
  ROOM_TITLE_MAX_LENGTH,
  ROOM_TYPES,
  VOTE_SCALE_HOURS,
} from "@/modules/rooms/types";
import { knowledgeEntries } from "@/modules/knowledge/schema";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

export const roomType = pgEnum("room_type", ROOM_TYPES);
export const roomStatus = pgEnum("room_status", ROOM_STATUSES);

/** Комнаты для командных церемоний (ADR 0009). Ведущий — тот, кто создал комнату. */
export const rooms = pgTable(
  "rooms",
  {
    ...baseColumns,
    type: roomType("type").notNull(),
    title: text("title").notNull(),
    status: roomStatus("status").notNull().default("open"),
    facilitatorId: uuid("facilitator_id")
      .notNull()
      .references(() => teamMembers.id),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (table) => [
    index("rooms_created_at_idx").on(table.createdAt.desc()),
    check(
      "rooms_title_length",
      sql`char_length(${table.title}) between 1 and ${sql.raw(String(ROOM_TITLE_MAX_LENGTH))}`,
    ),
    // Время закрытия есть ровно у закрытых комнат.
    check(
      "rooms_closed_at_matches_status",
      sql`(${table.status} = 'closed') = (${table.closedAt} is not null)`,
    ),
  ],
);

/** Участники комнаты. Один человек в комнате один раз. */
export const roomParticipants = pgTable(
  "room_participants",
  {
    ...baseColumns,
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    memberId: uuid("member_id")
      .notNull()
      .references(() => teamMembers.id),
  },
  (table) => [
    uniqueIndex("room_participants_unique")
      .on(table.roomId, table.memberId)
      .where(sql`${table.deletedAt} is null`),
    index("room_participants_member_idx").on(table.memberId),
  ],
);

/** Пункты повестки: задачи из бэклога и решение ведущего по каждой. */
export const roomAgendaItems = pgTable(
  "room_agenda_items",
  {
    ...baseColumns,
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id),
    position: integer("position").notNull(),
    decision: text("decision"),
    decisionHours: numeric("decision_hours", { precision: 6, scale: 1, mode: "number" }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedById: uuid("decided_by_id").references(() => teamMembers.id),
  },
  (table) => [
    uniqueIndex("room_agenda_items_task_unique")
      .on(table.roomId, table.taskId)
      .where(sql`${table.deletedAt} is null`),
    index("room_agenda_items_task_idx").on(table.taskId),
    check("room_agenda_items_position_positive", sql`${table.position} > 0`),
    check(
      "room_agenda_items_decision_length",
      sql`char_length(${table.decision}) between 1 and ${sql.raw(String(DECISION_MAX_LENGTH))}`,
    ),
    check(
      "room_agenda_items_decision_hours_range",
      sql`${table.decisionHours} > 0 and ${table.decisionHours} <= ${sql.raw(String(DECISION_HOURS_MAX))}`,
    ),
    // Решение, его время и автор появляются вместе; оценка без решения не бывает.
    check(
      "room_agenda_items_decision_complete",
      sql`num_nonnulls(${table.decision}, ${table.decidedAt}, ${table.decidedById}) in (0, 3)
        and (${table.decisionHours} is null or ${table.decision} is not null)`,
    ),
  ],
);

/** Голоса за пункт повестки. У человека один голос на пункт: передумал — голос заменяется. */
export const roomVotes = pgTable(
  "room_votes",
  {
    ...baseColumns,
    agendaItemId: uuid("agenda_item_id")
      .notNull()
      .references(() => roomAgendaItems.id),
    memberId: uuid("member_id")
      .notNull()
      .references(() => teamMembers.id),
    hours: integer("hours").notNull(),
  },
  (table) => [
    uniqueIndex("room_votes_unique")
      .on(table.agendaItemId, table.memberId)
      .where(sql`${table.deletedAt} is null`),
    check(
      "room_votes_hours_scale",
      sql`${table.hours} in (${sql.raw(VOTE_SCALE_HOURS.join(", "))})`,
    ),
  ],
);

export const retroColumn = pgEnum("retro_column", RETRO_COLUMNS);

/** Карточки доски ретро (ADR 0010). Удалённая карточка помечается deleted_at. */
export const roomRetroCards = pgTable(
  "room_retro_cards",
  {
    ...baseColumns,
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    authorId: uuid("author_id")
      .notNull()
      .references(() => teamMembers.id),
    column: retroColumn("column").notNull(),
    text: text("text").notNull(),
  },
  (table) => [
    index("room_retro_cards_room_idx").on(table.roomId, table.createdAt),
    index("room_retro_cards_author_idx").on(table.authorId),
    check(
      "room_retro_cards_text_length",
      sql`char_length(${table.text}) between 1 and ${sql.raw(String(RETRO_CARD_MAX_LENGTH))}`,
    ),
  ],
);

export const roomOutcomeKind = pgEnum("room_outcome_kind", ROOM_OUTCOME_KINDS);

/**
 * Что сделано из итогов комнаты (ADR 0011): из решения по пункту или карточки ретро —
 * задача или запись базы знаний. На каждый вид источника и цели своя колонка, чтобы работали
 * внешние ключи; заполнено ровно по одной. Из одного источника — не больше одного итога каждого вида.
 */
export const roomOutcomes = pgTable(
  "room_outcomes",
  {
    ...baseColumns,
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    agendaItemId: uuid("agenda_item_id").references(() => roomAgendaItems.id),
    retroCardId: uuid("retro_card_id").references(() => roomRetroCards.id),
    kind: roomOutcomeKind("kind").notNull(),
    taskId: uuid("task_id").references(() => tasks.id),
    knowledgeEntryId: uuid("knowledge_entry_id").references(() => knowledgeEntries.id),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => teamMembers.id),
  },
  (table) => [
    index("room_outcomes_room_idx").on(table.roomId),
    // Пустой источник уникальности не мешает: в PostgreSQL null не равен null.
    uniqueIndex("room_outcomes_agenda_item_unique")
      .on(table.agendaItemId, table.kind)
      .where(sql`${table.deletedAt} is null`),
    uniqueIndex("room_outcomes_retro_card_unique")
      .on(table.retroCardId, table.kind)
      .where(sql`${table.deletedAt} is null`),
    index("room_outcomes_task_idx").on(table.taskId),
    index("room_outcomes_knowledge_entry_idx").on(table.knowledgeEntryId),
    check(
      "room_outcomes_one_source",
      sql`num_nonnulls(${table.agendaItemId}, ${table.retroCardId}) = 1`,
    ),
    check(
      "room_outcomes_target_matches_kind",
      sql`num_nonnulls(${table.taskId}, ${table.knowledgeEntryId}) = 1
        and (${table.kind} = 'task') = (${table.taskId} is not null)`,
    ),
  ],
);

export type RoomRow = typeof rooms.$inferSelect;
export type NewRoomRow = typeof rooms.$inferInsert;
export type RoomParticipantRow = typeof roomParticipants.$inferSelect;
export type NewRoomParticipantRow = typeof roomParticipants.$inferInsert;
export type RoomAgendaItemRow = typeof roomAgendaItems.$inferSelect;
export type NewRoomAgendaItemRow = typeof roomAgendaItems.$inferInsert;
export type RoomVoteRow = typeof roomVotes.$inferSelect;
export type NewRoomVoteRow = typeof roomVotes.$inferInsert;
export type RoomRetroCardRow = typeof roomRetroCards.$inferSelect;
export type NewRoomRetroCardRow = typeof roomRetroCards.$inferInsert;
export type RoomOutcomeRow = typeof roomOutcomes.$inferSelect;
export type NewRoomOutcomeRow = typeof roomOutcomes.$inferInsert;
