import { Pool } from "pg";

import { readE2eDatabaseTarget } from "@/lib/db/e2e-env";

/** Последний день с метриками, YYYY-MM-DD: день, когда загрузились демо-данные. */
export async function readLatestMetricDay(): Promise<string> {
  const pool = new Pool({ connectionString: readE2eDatabaseTarget().url, max: 1 });
  try {
    const { rows } = await pool.query<{ day: string }>(
      "select max(day)::text as day from product_daily_stats",
    );
    return rows[0].day;
  } finally {
    await pool.end();
  }
}
