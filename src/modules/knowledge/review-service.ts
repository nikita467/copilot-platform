import { withTransaction } from "@/lib/db/client";
import { recordAuditEvent } from "@/modules/audit/service";
import { can, type Actor } from "@/modules/auth/permissions";
import { toEntryContent } from "@/modules/knowledge/entry-content";
import {
  isReadyForReview,
  NO_REVIEW,
  type ReviewColumns,
  toReviewAuditFields,
} from "@/modules/knowledge/entry-review";
import { findEntryForUpdate, updateEntryReview } from "@/modules/knowledge/repository";
import type { KnowledgeEntryRow } from "@/modules/knowledge/schema";

// Отметка «Проверено» (ADR 0026). Ставит и снимает владелец (knowledge.review).
// Отметка и событие в журнале — в одной транзакции. Правка записи снимает отметку в service.ts.

/** changed — запись изменили после того, как человек её открыл; incomplete — разбор не дописан. */
export type ReviewEntryResult =
  "reviewed" | "already_reviewed" | "changed" | "incomplete" | "not_found" | "forbidden";

export type UnreviewEntryResult = "unreviewed" | "not_reviewed" | "not_found" | "forbidden";

type ReviewCheck<Result> = (entry: KnowledgeEntryRow) => Result | null;

/** Блокирует запись, спрашивает `refuse` и меняет отметку. Отказ ничего не пишет. */
async function changeReview<Refusal, Done>(
  id: string,
  actor: Actor,
  refuse: ReviewCheck<Refusal>,
  next: ReviewColumns,
  done: Done,
): Promise<Refusal | Done | "not_found" | "forbidden"> {
  if (!can(actor.role, "knowledge.review")) return "forbidden";
  return withTransaction(async (tx) => {
    const entry = await findEntryForUpdate(tx, id);
    if (!entry) return "not_found";
    const refusal = refuse(entry);
    if (refusal !== null) return refusal;

    await updateEntryReview(tx, id, next);
    await recordAuditEvent(
      {
        actorType: "human",
        actorMemberId: actor.memberId,
        action: "updated",
        entityType: "knowledge_entry",
        entityId: id,
        before: toReviewAuditFields(entry),
        after: toReviewAuditFields({ ...next, authorId: entry.authorId }),
      },
      tx,
    );
    return done;
  });
}

/** `version` — из карточки, которую человек прочитал: отметка ставится только этому тексту. */
export async function reviewKnowledgeEntry(
  id: string,
  version: string,
  actor: Actor,
): Promise<ReviewEntryResult> {
  const refuse: ReviewCheck<ReviewEntryResult> = (entry) => {
    if (entry.reviewedAt !== null) return "already_reviewed";
    if (entry.updatedAt.toISOString() !== version) return "changed";
    return isReadyForReview(toEntryContent(entry)) ? null : "incomplete";
  };
  const review = { reviewedAt: new Date(), reviewedById: actor.memberId };
  return changeReview(id, actor, refuse, review, "reviewed");
}

export async function unreviewKnowledgeEntry(
  id: string,
  actor: Actor,
): Promise<UnreviewEntryResult> {
  const refuse: ReviewCheck<UnreviewEntryResult> = ({ reviewedAt }) =>
    reviewedAt === null ? "not_reviewed" : null;
  return changeReview(id, actor, refuse, NO_REVIEW, "unreviewed");
}
