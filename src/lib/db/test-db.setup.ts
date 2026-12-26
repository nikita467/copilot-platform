import { loadLocalEnv } from "@/lib/db/load-env";
import { prepareDatabase } from "@/lib/db/prepare-database";
import { readTestDatabaseTarget } from "@/lib/db/test-env";

// Глобальная подготовка для pnpm test:db (globalSetup в vitest.db.config.mts).
// Выполняется один раз перед всеми файлами: создаёт тестовую базу, если её нет, и накатывает миграции.
export default async function setup(): Promise<void> {
  loadLocalEnv();
  const target = readTestDatabaseTarget();
  // Процессы с тестами запускаются после этой функции и получают её переменные окружения.
  // Код тестов читает DATABASE_URL, поэтому подменяем его адресом тестовой базы.
  process.env.DATABASE_URL = target.url;

  await prepareDatabase(target);
}
