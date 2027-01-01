import { toLocalIsoDate } from "@/lib/date";
import { withTransaction } from "@/lib/db/client";
import { recordAuditEvent } from "@/modules/audit/service";
import { can, type Actor } from "@/modules/auth/permissions";
import {
  fromAnomalyColumns,
  toAnomalyColumns,
  toAnomalyKey,
} from "@/modules/knowledge/anomaly-case";
import { toAuditFields, toEntryColumns } from "@/modules/knowledge/entry-content";
import type { EntryInput } from "@/modules/knowledge/entry-form-schema";
import { insertAnomalyCase, listAnomalyCases } from "@/modules/knowledge/repository";
import type { CaseContent } from "@/modules/knowledge/types";
import { wasAnomaly } from "@/modules/metrics/service";
import type { AnomalyRef } from "@/modules/metrics/types";

// Разбор аномалии (ADR 0021): обычная запись «Разбор», которая помнит свою аномалию.

/** id разборов этих аномалий. Ключ — toAnomalyKey. */
export async function findAnomalyCases(anomalies: AnomalyRef[]): Promise<Map<string, string>> {
  if (anomalies.length === 0) return new Map();
  const rows = await listAnomalyCases(anomalies);
  return new Map(
    rows.flatMap((row) => {
      const anomaly = fromAnomalyColumns(row);
      return anomaly ? [[toAnomalyKey(anomaly), row.id] as const] : [];
    }),
  );
}

export type CaseInput = Extract<EntryInput, CaseContent>;

/** exists — разбор уже сделали; not_anomaly — в этот день с метрикой всё было в порядке. */
export type CreateAnomalyCaseResult =
  { status: "created"; id: string } | { status: "exists" | "not_anomaly" | "forbidden" };

/** Сохраняет разбор аномалии от имени человека. Текст он уже проверил и мог изменить. */
export async function createAnomalyCase(
  anomaly: AnomalyRef,
  input: CaseInput,
  { memberId, role }: Actor,
): Promise<CreateAnomalyCaseResult> {
  if (!can(role, "knowledge.edit")) return { status: "forbidden" };
  // Сегодняшний день не закончился: аномалии за него ещё нет.
  const isPast = anomaly.day < toLocalIsoDate(new Date());
  if (!isPast || !(await wasAnomaly(anomaly))) return { status: "not_anomaly" };

  return withTransaction(async (tx) => {
    const entry = await insertAnomalyCase(tx, {
      ...toEntryColumns(input),
      ...toAnomalyColumns(anomaly),
      authorId: memberId,
    });
    if (!entry) return { status: "exists" };
    await recordAuditEvent(
      {
        actorType: "human",
        actorMemberId: memberId,
        action: "created",
        entityType: "knowledge_entry",
        entityId: entry.id,
        before: null,
        after: { ...toAuditFields(entry), authorId: memberId, ...toAnomalyColumns(anomaly) },
      },
      tx,
    );
    return { status: "created", id: entry.id };
  });
}
