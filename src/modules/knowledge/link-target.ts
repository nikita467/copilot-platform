import type { KnowledgeLinkRow } from "@/modules/knowledge/schema";
import type { LinkTarget } from "@/modules/knowledge/types";

type TargetColumns = Pick<KnowledgeLinkRow, "targetEntryId" | "targetTaskId" | "targetAgentId">;

/** Цель связи → колонки таблицы: заполнена только та, что подходит к виду цели. */
export function toTargetColumns({ kind, id }: LinkTarget): TargetColumns {
  return {
    targetEntryId: kind === "entry" ? id : null,
    targetTaskId: kind === "task" ? id : null,
    targetAgentId: kind === "agent" ? id : null,
  };
}

/** Колонки таблицы → цель связи. null не бывает: «ровно одна цель» проверяет сама база. */
export function fromTargetColumns(columns: TargetColumns): LinkTarget | null {
  const { targetEntryId, targetTaskId, targetAgentId } = columns;
  if (targetEntryId !== null) return { kind: "entry", id: targetEntryId };
  if (targetTaskId !== null) return { kind: "task", id: targetTaskId };
  return targetAgentId === null ? null : { kind: "agent", id: targetAgentId };
}
