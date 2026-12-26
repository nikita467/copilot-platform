import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import { LOGIN_THROTTLE_KINDS } from "@/modules/login-throttle/types";

export const loginThrottleKind = pgEnum("login_throttle_kind", LOGIN_THROTTLE_KINDS);

const { id, createdAt, updatedAt } = baseColumns;

/**
 * Счётчики неудачных входов (ADR 0013). Это технические данные: истёкшие удаляются совсем,
 * поэтому deleted_at нет. Почты и адреса здесь нет, только хеш с ключом.
 */
export const loginThrottles = pgTable(
  "login_throttles",
  {
    id,
    createdAt,
    updatedAt,
    kind: loginThrottleKind("kind").notNull(),
    keyHash: text("key_hash").notNull(),
    attempts: integer("attempts").notNull(),
    /** Конец окна, а после превышения предела — конец паузы. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("login_throttles_key_unique").on(table.kind, table.keyHash),
    index("login_throttles_expires_at_idx").on(table.expiresAt),
    check("login_throttles_attempts_not_negative", sql`${table.attempts} >= 0`),
  ],
);
