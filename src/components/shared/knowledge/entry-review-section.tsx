import { ReviewBadge } from "@/components/shared/knowledge/review-badge";
import { ReviewButton } from "@/components/shared/knowledge/review-button";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import { isReadyForReview } from "@/modules/knowledge/entry-review";
import type { KnowledgeEntryCard } from "@/modules/knowledge/types";

const t = messages.Knowledge.review;

type EntryReviewSectionProps = {
  entry: KnowledgeEntryCard;
  /** id того, кто может ставить отметку, или null, если роль не может. */
  reviewerId: string | null;
};

/** Кто и когда проверил запись. Видят все, кнопка — только у того, кто может проверять. */
export function EntryReviewSection({ entry, reviewerId }: EntryReviewSectionProps) {
  const { review } = entry;
  const ready = isReadyForReview(entry);
  const hint = review === null && reviewerId === entry.authorId ? t.selfHint : undefined;
  return (
    <section aria-label={t.label} className="flex flex-col gap-3 border-t pt-4">
      {review ? (
        <p className="flex flex-wrap items-center gap-2">
          <ReviewBadge review={review} />
          <span>
            {review.reviewerName}
            <span aria-hidden> · </span>
            <time dateTime={review.reviewedAt}>{formatDateTime(new Date(review.reviewedAt))}</time>
          </span>
        </p>
      ) : (
        <p className="text-muted-foreground">{t.notReviewed}</p>
      )}
      {reviewerId !== null &&
        (ready ? (
          <ReviewButton
            entryId={entry.id}
            version={entry.version}
            reviewed={review !== null}
            hint={hint}
          />
        ) : (
          <p>{t.incompleteHint}</p>
        ))}
    </section>
  );
}
