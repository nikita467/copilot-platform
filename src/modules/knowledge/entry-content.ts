import type { EntryInput } from "@/modules/knowledge/entry-form-schema";
import type { KnowledgeEntryRow } from "@/modules/knowledge/schema";
import { CASE_TYPE, type EntryContent } from "@/modules/knowledge/types";

// Содержание записи ↔ колонки базы. У разбора свои поля, у остальных типов — один текст.

export type EntryColumns = Pick<
  KnowledgeEntryRow,
  "title" | "type" | "body" | "problem" | "actions" | "result"
>;

/** Все колонки содержания: чужие для этого типа — null. */
export function toEntryColumns(input: EntryInput): EntryColumns {
  return input.type === CASE_TYPE
    ? { ...input, body: null }
    : { ...input, problem: null, actions: null, result: null };
}

/** Строка базы → содержание. Нужное поле заполнено всегда: за этим следит база. */
export function toEntryContent(row: Omit<EntryColumns, "title">): EntryContent {
  if (row.type !== CASE_TYPE) return { type: row.type, body: row.body ?? "" };
  const { type, problem, actions, result } = row;
  return { type, problem: problem ?? "", actions, result };
}

/** Поля для журнала: только те, что есть у записи этого типа. */
export const toAuditFields = (row: EntryColumns) => ({ title: row.title, ...toEntryContent(row) });
