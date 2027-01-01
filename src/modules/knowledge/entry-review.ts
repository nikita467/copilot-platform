import type { KnowledgeEntryRow } from "@/modules/knowledge/schema";
import { CASE_TYPE, type EntryContent } from "@/modules/knowledge/types";

// «Проверено» у записи (ADR 0026). Чистые функции: базу меняют сервис и репозиторий.

export type ReviewColumns = Pick<KnowledgeEntryRow, "reviewedAt" | "reviewedById">;

export const NO_REVIEW = { reviewedAt: null, reviewedById: null } as const satisfies ReviewColumns;

/** Проверил сам автор. Автор записи не меняется, поэтому хранить это отдельно не нужно. */
export const isSelfReview = (authorId: string, reviewerId: string) => authorId === reviewerId;

/** Разбор проверяют целиком: пока есть пустые поля, проверять рано. */
export const isReadyForReview = (content: EntryContent) =>
  content.type !== CASE_TYPE || (content.actions !== null && content.result !== null);

/** Поля для журнала. selfReview пишем явно: её видно, не сверяя автора записи. */
export function toReviewAuditFields({
  authorId,
  reviewedAt,
  reviewedById,
}: ReviewColumns & { authorId: string }) {
  return {
    reviewedAt: reviewedAt?.toISOString() ?? null,
    reviewedById,
    selfReview: reviewedById === null ? null : isSelfReview(authorId, reviewedById),
  };
}
