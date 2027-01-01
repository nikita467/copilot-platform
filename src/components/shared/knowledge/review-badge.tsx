import { CircleCheckIcon } from "lucide-react";

import messages from "@/messages/ru.json";
import type { EntryReview } from "@/modules/knowledge/types";

const t = messages.Knowledge.review;

/** «Проверено». Если проверил сам автор, это сказано словами, а не только видно по имени. */
export function ReviewBadge({ review }: { review: EntryReview }) {
  return (
    <span className="inline-flex min-h-6 items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2 text-xs font-medium text-success">
      <CircleCheckIcon aria-hidden className="size-3.5 shrink-0" />
      {review.isSelfReview ? t.selfReviewed : t.reviewed}
    </span>
  );
}
