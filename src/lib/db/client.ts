import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { readDatabaseUrl } from "@/lib/db/env";
import * as schema from "@/lib/db/schema";

export type Database = NodePgDatabase<typeof schema> & { $client: Pool };

export type DbTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** «База или транзакция»: репозиторий может работать и внутри чужой транзакции. */
export type DbExecutor = Database | DbTransaction;

// В режиме разработки Next.js перезагружает модули при каждой правке.
// Храним клиент в globalThis, иначе с каждой перезагрузкой открывался бы новый пул подключений.
const globalForDb = globalThis as unknown as { copilotDb?: Database };

/**
 * Клиент базы. Создаётся при первом вызове, а не при импорте:
 * так `pnpm build` и тесты работают без запущенной базы и без DATABASE_URL.
 * Вызывать только из репозиториев (src/modules/<раздел>/repository.ts).
 */
export function getDb(): Database {
  if (!globalForDb.copilotDb) {
    const pool = new Pool({ connectionString: readDatabaseUrl() });
    globalForDb.copilotDb = drizzle(pool, { schema });
  }
  return globalForDb.copilotDb;
}

/**
 * Выполняет `work` в одной транзакции: если что-то упадёт, не сохранится ничего.
 * Сервис получает транзакцию и передаёт её в репозитории, сам запросов не пишет.
 */
export async function withTransaction<T>(work: (tx: DbTransaction) => Promise<T>): Promise<T> {
  return getDb().transaction(work);
}

/**
 * Закрывает подключения. Нужно скриптам и тестам, чтобы процесс завершился;
 * приложению — нет, его подключения живут, пока работает сервер.
 */
export async function closeDb(): Promise<void> {
  const db = globalForDb.copilotDb;
  if (!db) return;
  globalForDb.copilotDb = undefined;
  await db.$client.end();
}
