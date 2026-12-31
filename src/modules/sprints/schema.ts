import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import { SPRINT_GOAL_MAX_LENGTH, SPRINT_TITLE_MAX_LENGTH } from "@/modules/sprints/types";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

/**
 * Спринты (ADR 0022). «Запланирован», «Идёт» и «Пора закрыть» не хранятся: их вычисляют из дат.
 * Что даты открытых спринтов не пересекаются, следит сервис: в базе такое правило сломало бы seed.
 */
export const sprints = pgTable(
  "sprints",
  {
    ...baseColumns,
    title: text("title").notNull(),
    goal: text("goal"),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => teamMembers.id),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedById: uuid("closed_by_id").references(() => teamMembers.id),
  },
  (table) => [
    index("sprints_start_date_idx").on(table.startDate.desc()),
    check(
      "sprints_title_length",
      sql`char_length(${table.title}) between 1 and ${sql.raw(String(SPRINT_TITLE_MAX_LENGTH))}`,
    ),
    check(
      "sprints_goal_length",
      sql`char_length(${table.goal}) between 1 and ${sql.raw(String(SPRINT_GOAL_MAX_LENGTH))}`,
    ),
    check("sprints_dates_order", sql`${table.endDate} >= ${table.startDate}`),
    check(
      "sprints_closed_complete",
      sql`num_nonnulls(${table.closedAt}, ${table.closedById}) in (0, 2)`,
    ),
  ],
);

/**
 * Задачи спринта. Убранная задача остаётся с датой: по этим датам видно, как менялся объём.
 * Добавили снова — это новая строка.
 */
export const sprintTasks = pgTable(
  "sprint_tasks",
  {
    ...baseColumns,
    sprintId: uuid("sprint_id")
      .notNull()
      .references(() => sprints.id),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
    addedById: uuid("added_by_id")
      .notNull()
      .references(() => teamMembers.id),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    removedById: uuid("removed_by_id").references(() => teamMembers.id),
  },
  (table) => [
    uniqueIndex("sprint_tasks_active_unique")
      .on(table.sprintId, table.taskId)
      .where(sql`${table.removedAt} is null and ${table.deletedAt} is null`),
    index("sprint_tasks_task_idx").on(table.taskId),
    check(
      "sprint_tasks_removed_complete",
      sql`num_nonnulls(${table.removedAt}, ${table.removedById}) in (0, 2)`,
    ),
    check("sprint_tasks_removed_after_added", sql`${table.removedAt} >= ${table.addedAt}`),
  ],
);

export type SprintRow = typeof sprints.$inferSelect;
export type NewSprintRow = typeof sprints.$inferInsert;
export type SprintTaskRow = typeof sprintTasks.$inferSelect;
export type NewSprintTaskRow = typeof sprintTasks.$inferInsert;
