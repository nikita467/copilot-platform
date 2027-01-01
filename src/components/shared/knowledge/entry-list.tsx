import Link from "next/link";

import { CaseExcerptLines } from "@/components/shared/knowledge/case-excerpt";
import { EntryTypeBadge } from "@/components/shared/knowledge/entry-type-badge";
import { ReviewBadge } from "@/components/shared/knowledge/review-badge";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { KnowledgeEntryListItem } from "@/modules/knowledge/types";

const t = messages.Knowledge;

/** Список записей. Ссылка — название, рядом автор, дата, тип и отметка «Проверено», у разбора — начало его полей. */
export function EntryList({ entries }: { entries: KnowledgeEntryListItem[] }) {
  return (
    <ul
      aria-label={t.list}
      className="flex flex-col divide-y rounded-xl border bg-card text-sm text-card-foreground"
    >
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
        >
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="font-medium break-words">
              <Link
                href={`/knowledge/${entry.id}`}
                className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
              >
                {entry.title}
              </Link>
            </h2>
            <p className="text-muted-foreground">
              {entry.authorName}
              <span aria-hidden> · </span>
              <time dateTime={entry.createdAt}>{formatDateTime(new Date(entry.createdAt))}</time>
            </p>
            {entry.caseExcerpt && <CaseExcerptLines excerpt={entry.caseExcerpt} />}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {entry.review && <ReviewBadge review={entry.review} />}
            <EntryTypeBadge type={entry.type} />
          </div>
        </li>
      ))}
    </ul>
  );
}
