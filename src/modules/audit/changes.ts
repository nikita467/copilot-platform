import type { AuditFields } from "@/modules/audit/schema";

export type AuditChanges = { before: AuditFields | null; after: AuditFields | null };

function isSameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Оставляет в «до» и «после» только поля, которые изменились, чтобы журнал не хранил лишнего.
 * Если одной из сторон нет (создание или удаление), другая возвращается целиком.
 * Если ничего не изменилось — обе стороны пустые объекты.
 */
export function diffChanges(before: AuditFields | null, after: AuditFields | null): AuditChanges {
  if (before === null || after === null) return { before, after };

  const changedBefore: AuditFields = {};
  const changedAfter: AuditFields = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (isSameValue(before[key], after[key])) continue;
    changedBefore[key] = before[key] ?? null;
    changedAfter[key] = after[key] ?? null;
  }
  return { before: changedBefore, after: changedAfter };
}
