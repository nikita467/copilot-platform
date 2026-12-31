import { CircleAlertIcon, LockIcon } from "lucide-react";
import type { ReactNode } from "react";

import { SprintStateBadge } from "@/components/shared/sprints/sprint-state-badge";
import { fillTemplate } from "@/lib/fill-template";
import { formatDateTime, formatDayRange, formatHours, formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { SprintView } from "@/modules/sprints/types";

const t = messages.Sprints.sprint;

/**
 * id заголовка спринта: на него переходит фокус, когда спринт закрыли. У каждого спринта свой:
 * Next.js держит прошлые страницы скрытыми в разметке, и одинаковые id спорили бы между собой.
 */
export const sprintHeadingId = (sprintId: string) => `sprint-heading-${sprintId}`;

function Total({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold">{children}</dd>
    </div>
  );
}

type SprintHeaderProps = {
  sprint: SprintView;
  /** Кнопки справа от названия: «Изменить», «Закрыть спринт». */
  actions: ReactNode;
};

/** Название, состояние, даты, цель и итоги спринта. */
export function SprintHeader({ sprint, actions }: SprintHeaderProps) {
  const { totals } = sprint;
  const headingId = sprintHeadingId(sprint.id);
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          {/* h2: h1 страницы — название раздела «Спринты» в шапке. tabIndex — для фокуса из кода. */}
          <h2
            id={headingId}
            tabIndex={-1}
            className="text-xl font-semibold break-words outline-none"
          >
            {sprint.title}
          </h2>
          <div className="flex">
            <SprintStateBadge state={sprint.state} />
          </div>
        </div>
        <div className="flex flex-wrap items-start justify-end gap-2">{actions}</div>
      </div>

      <p className="text-sm text-muted-foreground">
        {formatDayRange(sprint.startDate, sprint.endDate)}
        <span aria-hidden> · </span>
        {fillTemplate(t.createdBy, { name: sprint.createdBy })}
        {sprint.closedAt && (
          <>
            <span aria-hidden> · </span>
            {t.closedAt}{" "}
            <time dateTime={sprint.closedAt}>{formatDateTime(new Date(sprint.closedAt))}</time>
          </>
        )}
      </p>
      {sprint.goal && <p className="text-sm break-words whitespace-pre-line">{sprint.goal}</p>}

      <dl aria-label={t.totals.label} className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Total label={t.totals.tasks}>
          {fillTemplate(t.totals.ofTotal, { done: totals.done, total: totals.tasks })}
        </Total>
        <Total label={t.totals.hours}>
          {fillTemplate(t.totals.ofTotal, {
            done: formatHours(totals.doneHours),
            total: formatHours(totals.hours),
          })}
        </Total>
        <Total label={t.totals.unestimated}>{formatNumber(totals.unestimated)}</Total>
      </dl>

      {sprint.state === "closed" && (
        <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
          <LockIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t.closedNotice}
        </p>
      )}
      {sprint.state === "overdue" && (
        <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
          <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t.overdueNotice}
        </p>
      )}
    </section>
  );
}
