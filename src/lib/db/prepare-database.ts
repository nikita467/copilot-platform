import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, escapeIdentifier } from "pg";

import type { TestDatabaseTarget } from "@/lib/db/test-env";

// Подготовка баз для тестов: pnpm test:db и pnpm test:e2e. Приложение этот файл не использует.

async function withClient<T>(url: string, work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Создаёт базу, если её нет, и накатывает миграции. */
export async function prepareDatabase({
  url,
  databaseName,
  maintenanceUrl,
}: TestDatabaseTarget): Promise<void> {
  await withClient(maintenanceUrl, async (client) => {
    const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [
      databaseName,
    ]);
    if (existing.rowCount === 0) {
      // Имя базы нельзя передать параметром $1, поэтому оно проверено в readTestDatabaseTarget
      // и экранировано как идентификатор.
      await client.query(`CREATE DATABASE ${escapeIdentifier(databaseName)}`);
    }
  });
  await withClient(url, (client) =>
    migrate(drizzle(client), { migrationsFolder: "./src/lib/db/migrations" }),
  );
}

/** Удаляет базу целиком. Только для баз, которые тесты каждый раз создают заново. */
export async function dropDatabase({
  databaseName,
  maintenanceUrl,
}: TestDatabaseTarget): Promise<void> {
  await withClient(maintenanceUrl, (client) =>
    // force закрывает подключения, оставшиеся от прерванного запуска.
    client.query(`DROP DATABASE IF EXISTS ${escapeIdentifier(databaseName)} WITH (FORCE)`),
  );
}
