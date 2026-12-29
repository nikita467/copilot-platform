import { Pool } from "pg";

import { readE2eDatabaseTarget } from "@/lib/db/e2e-env";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";

/** Возвращает демо-предложение в «ждёт решения», даже если соседний тест его уже подтвердил. */
export async function makeDemoProposalPending(): Promise<void> {
  const pool = new Pool({ connectionString: readE2eDatabaseTarget().url, max: 1 });
  try {
    const { rowCount } = await pool.query(
      "update assistant_proposals set status = 'pending', stale_reason = null, decided_by = null, decided_at = null where id = $1",
      [DEMO_PROPOSALS[0].id],
    );
    if (rowCount !== 1) throw new Error("Демо-предложение не найдено");
  } finally {
    await pool.end();
  }
}
