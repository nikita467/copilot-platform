import { Pool } from "pg";

import { readE2eDatabaseTarget } from "@/lib/db/e2e-env";

/** Убирает разборы аномалий: при повторе теста разбор с прошлой попытки уже был бы в базе. */
export async function removeAnomalyCases(): Promise<void> {
  const pool = new Pool({ connectionString: readE2eDatabaseTarget().url, max: 1 });
  try {
    await pool.query("delete from knowledge_entries where anomaly_day is not null");
  } finally {
    await pool.end();
  }
}
