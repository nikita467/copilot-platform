const MISSING_TEST_URL_MESSAGE =
  "Не задан TEST_DATABASE_URL — добавь его в .env.local по образцу .env.example";

// Имя базы попадает в CREATE DATABASE, поэтому разрешаем только простые имена.
const SAFE_DATABASE_NAME = /^[a-z][a-z0-9_]*$/;

export type TestDatabaseTarget = {
  /** Адрес тестовой базы: на него переключаются тесты. */
  url: string;
  /** Имя тестовой базы, например copilot_test. */
  databaseName: string;
  /** Адрес служебной базы postgres на том же сервере: из неё создаём тестовую. */
  maintenanceUrl: string;
};

/**
 * Читает TEST_DATABASE_URL и проверяет, что он не указывает на рабочую базу из DATABASE_URL.
 * Тесты перезаписывают демо-данные и оставляют записи в журнале, поэтому рабочую базу им давать нельзя.
 */
export function readTestDatabaseTarget(
  env: Record<string, string | undefined> = process.env,
): TestDatabaseTarget {
  const url = env.TEST_DATABASE_URL?.trim();
  if (!url) throw new Error(MISSING_TEST_URL_MESSAGE);

  const parsed = parsePostgresUrl(url, "TEST_DATABASE_URL");
  const databaseName = decodeURIComponent(parsed.pathname.slice(1));
  if (!SAFE_DATABASE_NAME.test(databaseName)) {
    throw new Error(
      "Имя тестовой базы в TEST_DATABASE_URL: только строчные латинские буквы, цифры и _",
    );
  }

  const appUrl = env.DATABASE_URL?.trim();
  if (appUrl && sameDatabase(parsed, parsePostgresUrl(appUrl, "DATABASE_URL"))) {
    throw new Error(
      "TEST_DATABASE_URL указывает на ту же базу, что и DATABASE_URL: тесты стёрли бы рабочие данные",
    );
  }

  const maintenance = new URL(url);
  maintenance.pathname = "/postgres";
  return { url, databaseName, maintenanceUrl: maintenance.toString() };
}

function parsePostgresUrl(url: string, variable: string): URL {
  if (!/^postgres(ql)?:\/\//.test(url)) {
    throw new Error(`${variable} должен начинаться с postgres:// или postgresql://`);
  }
  return new URL(url);
}

function sameDatabase(a: URL, b: URL): boolean {
  const key = (u: URL) => `${u.hostname}:${u.port || "5432"}${u.pathname}`;
  return key(a) === key(b);
}
