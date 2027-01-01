import { RoleNotice } from "@/components/shared/auth/role-notice";
import { CaseContentList } from "@/components/shared/knowledge/case-content-list";
import { EditEntryButton } from "@/components/shared/knowledge/edit-entry-button";
import { EntryReviewSection } from "@/components/shared/knowledge/entry-review-section";
import { EntryTypeBadge } from "@/components/shared/knowledge/entry-type-badge";
import { ReviewBadge } from "@/components/shared/knowledge/review-badge";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import { CASE_TYPE, type KnowledgeEntryCard } from "@/modules/knowledge/types";
import { describeAnomalyRef } from "@/modules/metrics/describe-anomaly";
import { tourBlock } from "@/modules/tour/steps";

const t = messages.Knowledge;

type EntryDetailsProps = {
  entry: KnowledgeEntryCard;
  canEdit: boolean;
  /** id того, кто может поставить «Проверено», или null. */
  reviewerId: string | null;
};

/** Запись: название, тип, автор, дата и текст либо поля разбора. Текст обычный, разметка в нём не работает. */
export function EntryDetails({ entry, canEdit, reviewerId }: EntryDetailsProps) {
  return (
    <article
      {...tourBlock("case")}
      className="flex flex-col gap-4 rounded-xl border bg-card p-6 text-sm text-card-foreground"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h2 className="min-w-0 text-xl font-semibold break-words text-heading">{entry.title}</h2>
        {canEdit ? <EditEntryButton entry={entry} /> : <RoleNotice />}
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <EntryTypeBadge type={entry.type} />
          {/* Видно до чтения. Кто и когда проверил — под текстом. */}
          {entry.review && <ReviewBadge review={entry.review} />}
        </div>
        <dl className="flex flex-wrap gap-x-6 gap-y-2">
          <div className="flex gap-1">
            <dt className="text-muted-foreground">{t.author}:</dt>
            <dd>{entry.authorName}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-muted-foreground">{t.created}:</dt>
            <dd>
              <time dateTime={entry.createdAt}>{formatDateTime(new Date(entry.createdAt))}</time>
            </dd>
          </div>
          {entry.anomaly && (
            <div className="flex gap-1">
              <dt className="text-muted-foreground">{t.anomaly}:</dt>
              <dd>{describeAnomalyRef(entry.anomaly)}</dd>
            </div>
          )}
        </dl>
      </div>
      {entry.type === CASE_TYPE ? (
        <CaseContentList content={entry} />
      ) : (
        <p className="max-w-prose leading-6 break-words whitespace-pre-wrap">{entry.body}</p>
      )}
      <EntryReviewSection entry={entry} reviewerId={reviewerId} />
    </article>
  );
}
