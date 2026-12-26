import { timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Колонки, которые по правилам проекта есть в каждой таблице:
 * uuid-ключ, время создания и изменения, пометка «удалено» вместо настоящего удаления.
 */
export const baseColumns = {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
};
