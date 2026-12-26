import { readTestDatabaseTarget, type TestDatabaseTarget } from "@/lib/db/test-env";

/** База сквозных тестов. Имя задано здесь, потому что эта база при каждом запуске удаляется. */
export const E2E_DATABASE_NAME = "copilot_e2e";

/** База сквозных тестов на том же сервере, что и TEST_DATABASE_URL: ещё одна настройка не нужна. */
export function readE2eDatabaseTarget(
  env: Record<string, string | undefined> = process.env,
): TestDatabaseTarget {
  const url = new URL(readTestDatabaseTarget(env).url);
  url.pathname = `/${E2E_DATABASE_NAME}`;
  // Повторная проверка: рабочая база не должна называться так же, иначе мы бы её удалили.
  return readTestDatabaseTarget({ ...env, TEST_DATABASE_URL: url.toString() });
}
