import { and, asc, eq, isNull } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { aiServices, type AiServiceRow } from "@/modules/ai-services/schema";
import type { AiServiceKey } from "@/modules/ai-services/types";

// Запросы к таблице ai_services — только здесь. Удалённые (deleted_at) не возвращаются.

/** Сервисы по алфавиту. */
export async function listAiServices(): Promise<AiServiceRow[]> {
  return getDb()
    .select()
    .from(aiServices)
    .where(isNull(aiServices.deletedAt))
    .orderBy(asc(aiServices.name));
}

/** id включённого сервиса по его постоянному имени. */
export async function findEnabledAiServiceId(key: AiServiceKey): Promise<string | undefined> {
  const [row] = await getDb()
    .select({ id: aiServices.id })
    .from(aiServices)
    .where(
      and(eq(aiServices.key, key), eq(aiServices.status, "enabled"), isNull(aiServices.deletedAt)),
    )
    .limit(1);
  return row?.id;
}

export async function findAiService(id: string): Promise<AiServiceRow | undefined> {
  const [row] = await getDb()
    .select()
    .from(aiServices)
    .where(and(eq(aiServices.id, id), isNull(aiServices.deletedAt)))
    .limit(1);
  return row;
}
