import { Pool } from "pg";

import { readE2eDatabaseTarget } from "@/lib/db/e2e-env";

/**
 * Возвращает источники к началу: при повторе теста разбор с прошлой попытки уже был бы в базе.
 * Сами записи остаются: убираем только то, что связывает их с карточкой, решением или задачей.
 */
async function run(sql: string, params: string[]): Promise<void> {
  const pool = new Pool({ connectionString: readE2eDatabaseTarget().url, max: 1 });
  try {
    await pool.query(sql, params);
  } finally {
    await pool.end();
  }
}

/** Источник — id карточки ретро или пункта повестки. */
export const forgetRoomEntry = (sourceId: string) =>
  run(
    "delete from room_outcomes where kind = 'knowledge_entry' and $1::uuid in (retro_card_id, agenda_item_id)",
    [sourceId],
  );

export const forgetTaskCases = (taskId: string) =>
  run("delete from knowledge_links where type = 'based_on' and target_task_id = $1", [taskId]);
