const MISSING_URL_MESSAGE =
  "Не задан DATABASE_URL — скопируй .env.example в .env.local и запусти базу: pnpm db:up";

/**
 * Достаёт адрес базы из переменных окружения и проверяет, что это PostgreSQL.
 * Принимает env параметром, чтобы функцию было легко проверить тестом.
 */
export function readDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
  const url = env.DATABASE_URL?.trim();
  if (!url) throw new Error(MISSING_URL_MESSAGE);
  if (!/^postgres(ql)?:\/\//.test(url)) {
    throw new Error("DATABASE_URL должен начинаться с postgres:// или postgresql://");
  }
  return url;
}
