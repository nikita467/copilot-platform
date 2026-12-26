import { sql } from "drizzle-orm";
import { check, integer, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import { users } from "@/modules/users/schema";

export const teamRole = pgEnum("team_role", [
  "product_manager",
  "developer",
  "designer",
  "analyst",
  "qa",
]);

/** Сколько часов в неделю максимум можно поставить участнику. */
export const MAX_WEEKLY_CAPACITY_HOURS = 80;

/** Участники команды. Вход в систему у участника может быть, а может и не быть (user_id пустой). */
export const teamMembers = pgTable(
  "team_members",
  {
    ...baseColumns,
    fullName: text("full_name").notNull(),
    role: teamRole("role").notNull(),
    weeklyCapacityHours: integer("weekly_capacity_hours").notNull(),
    userId: uuid("user_id")
      .unique()
      .references(() => users.id),
  },
  (table) => [
    check(
      "team_members_weekly_capacity_hours_range",
      sql`${table.weeklyCapacityHours} between 0 and ${sql.raw(String(MAX_WEEKLY_CAPACITY_HOURS))}`,
    ),
  ],
);

export type TeamMember = typeof teamMembers.$inferSelect;
