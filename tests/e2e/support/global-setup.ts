import { closeDb, getDb } from "@/lib/db/client";
import { readE2eDatabaseTarget } from "@/lib/db/e2e-env";
import { dropDatabase, prepareDatabase } from "@/lib/db/prepare-database";
import { seedDemoData } from "@/seed/seed";

import { demoPassword } from "./demo";

/** Один раз перед всеми тестами: база создаётся заново, следов прошлых запусков в ней нет. */
export default async function globalSetup(): Promise<void> {
  const target = readE2eDatabaseTarget();
  await dropDatabase(target);
  await prepareDatabase(target);

  // Клиент базы читает DATABASE_URL. Подменяем на время загрузки и возвращаем: процессы с тестами
  // получат наши переменные и снова сверят, что база тестов — не рабочая.
  const appUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = target.url;
  try {
    await seedDemoData(getDb(), new Date(), { demoPassword: demoPassword() });
  } finally {
    await closeDb();
    if (appUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = appUrl;
  }
}
