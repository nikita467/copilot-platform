import { Pool } from "pg";

import { readE2eDatabaseTarget } from "@/lib/db/e2e-env";

/** Добавляет непрочитанное уведомление: демо-уведомления меняли бы соседние тесты. */
export async function addUnreadNotification(recipientId: string, title: string): Promise<void> {
  const pool = new Pool({ connectionString: readE2eDatabaseTarget().url, max: 1 });
  try {
    await pool.query(
      "insert into notifications (recipient_id, type, title, body) values ($1, 'task_changed', $2, '')",
      [recipientId, title],
    );
  } finally {
    await pool.end();
  }
}
