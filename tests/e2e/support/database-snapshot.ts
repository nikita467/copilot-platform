import { Pool } from "pg";

import { readE2eDatabaseTarget } from "@/lib/db/e2e-env";

/** Отпечаток каждой таблицы: число строк и хеш всего содержимого. Любое изменение его поменяет. */
export async function takeDatabaseSnapshot(): Promise<Record<string, string>> {
  const pool = new Pool({ connectionString: readE2eDatabaseTarget().url, max: 1 });
  try {
    const tables = await pool.query<{ name: string }>(
      "select quote_ident(tablename) as name from pg_tables where schemaname = 'public' order by 1",
    );
    const snapshot: Record<string, string> = {};
    for (const { name } of tables.rows) {
      // Имя таблицы — из самой базы и уже в кавычках; параметром его передать нельзя.
      const { rows } = await pool.query<{ print: string }>(
        `select count(*) || ':' || coalesce(md5(string_agg(t::text, '|' order by t::text)), '') as print from ${name} t`,
      );
      snapshot[name] = rows[0].print;
    }
    return snapshot;
  } finally {
    await pool.end();
  }
}
