import { ChartColumnDecreasingIcon } from "lucide-react";
import type { ReactNode } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { BurndownChart } from "@/components/shared/sprints/sprint-page/burndown-chart";
import { BurndownTable } from "@/components/shared/sprints/sprint-page/burndown-table";
import { fillTemplate } from "@/lib/fill-template";
import { formatHours, formatNumber } from "@/lib/format";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import type {
  SprintBurndown as Burndown,
  SprintState,
  SprintVolume,
} from "@/modules/sprints/types";

const t = messages.Sprints.sprint.burndown;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold">{children}</dd>
    </div>
  );
}

const describeVolume = ({ tasks, hours }: SprintVolume) =>
  tasks === 0
    ? t.facts.none
    : fillTemplate(t.facts.volume, {
        hours: formatHours(hours),
        tasks: countLabel(tasks, messages.Sprints.tasksCount),
      });

/** Что важно знать об этом графике. Пояснения только те, что к нему относятся. */
function getNotes({ days, planned, removed, unestimated }: Burndown, state: SprintState): string[] {
  return [
    state === "planned" && t.notes.planned,
    state === "overdue" && t.notes.overdue,
    days.some(({ kind }) => kind === "today") && t.notes.today,
    unestimated > 0 && fillTemplate(t.notes.unestimated, { count: formatNumber(unestimated) }),
    planned.hours === 0 && t.notes.noPlan,
    removed.tasks > 0 && t.notes.removed,
    t.notes.method,
  ].filter((note) => note !== false);
}

type SprintBurndownProps = { sprintId: string; state: SprintState; burndown: Burndown };

/** Вкладка «Остаток часов»: сколько работы оставалось в конце каждого рабочего дня. */
export function SprintBurndown({ sprintId, state, burndown }: SprintBurndownProps) {
  const { days, planned, added, removed, now, unestimated } = burndown;
  const max = Math.max(
    planned.hours,
    ...days.map(({ left }) => (left ? left.planned + left.added : 0)),
  );
  if (days.length === 0 || max === 0) {
    const [title, description] =
      days.length === 0
        ? [t.noDaysTitle, t.noDaysDescription]
        : unestimated > 0
          ? [
              t.noHoursTitle,
              fillTemplate(t.notes.unestimated, { count: formatNumber(unestimated) }),
            ]
          : [t.emptyTitle, t.emptyDescription];
    return <EmptyState icon={ChartColumnDecreasingIcon} title={title} description={description} />;
  }

  const headingId = `sprint-burndown-${sprintId}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h3 id={headingId} className="text-base font-semibold">
        {t.title}
      </h3>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Fact label={t.facts.planned}>{describeVolume(planned)}</Fact>
        <Fact label={t.facts.added}>{describeVolume(added)}</Fact>
        <Fact label={t.facts.removed}>{describeVolume(removed)}</Fact>
        <Fact label={state === "closed" ? t.facts.leftClosed : t.facts.left}>
          {formatHours(now.planned + now.added)}
        </Fact>
      </dl>
      <BurndownChart days={days} max={max} />
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
        {getNotes(burndown, state).map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <BurndownTable days={days} />
    </section>
  );
}
