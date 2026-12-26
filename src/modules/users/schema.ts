import { sql } from "drizzle-orm";
import { pgEnum, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import { THEMES } from "@/lib/theme";
import { APP_ROLES } from "@/modules/users/types";

/**
 * Права в приложении (ADR 0012): владелец — всё; участник — задачи, комнаты, база знаний;
 * наблюдатель — только чтение. Роль в команде (дизайнер, разработчик) — отдельно, в team_members.role.
 */
export const appRole = pgEnum("app_role", APP_ROLES);

export type { AppRole } from "@/modules/users/types";

export const uiTheme = pgEnum("ui_theme", THEMES);

/**
 * Пользователи, которые входят в систему. Поля name, email, image и email_verified_at
 * совпадают с тем, что ждёт Auth.js. Роль по умолчанию не задана: её выбирают явно.
 * password_hash — только хеш scrypt (src/modules/auth/password.ts); пустой — входа по паролю нет.
 */
export const users = pgTable(
  "users",
  {
    ...baseColumns,
    email: text("email").notNull(),
    name: text("name").notNull(),
    image: text("image"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    appRole: appRole("app_role").notNull(),
    passwordHash: text("password_hash"),
    // Пусто — человек ещё не выбирал тему: действует та, что запомнил его браузер.
    theme: uiTheme("theme"),
  },
  // Почта уникальна без учёта регистра: Anna@x.ru и anna@x.ru — один пользователь.
  (table) => [uniqueIndex("users_email_unique").on(sql`lower(${table.email})`)],
);

export type User = typeof users.$inferSelect;
