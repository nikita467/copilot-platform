import Link from "next/link";

import { SprintStateBadge } from "@/components/shared/sprints/sprint-state-badge";
import { fillTemplate } from "@/lib/fill-template";
import { formatDayRange, formatHours } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { SprintListItem, SprintState } from "@/modules/sprints/types";

const t = messages.Sprints;

type Group = keyof typeof t.groups;

const GROUPS: { key: Group; states: SprintState[] }[] = [
  { key: "current", states: ["active", "overdue"] },
  { key: "planned", states: ["planned"] },
  { key: "closed", states: ["closed"] },
];

function SprintCard({ sprint }: { sprint: SprintListItem }) {
  const { totals } = sprint;
  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-sm text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="min-w-0 text-base font-medium break-words">
          <Link
            href={`/sprints/${sprint.id}`}
            className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
          >
            {sprint.title}
          </Link>
        </h3>
        <SprintStateBadge state={sprint.state} />
      </div>
      <p className="text-muted-foreground">{formatDayRange(sprint.startDate, sprint.endDate)}</p>
      {sprint.goal && <p className="break-words whitespace-pre-line">{sprint.goal}</p>}
      <p className="mt-auto text-muted-foreground">
        {fillTemplate(t.progress, { done: totals.done, total: totals.tasks })}
        <span aria-hidden> · </span>
        {fillTemplate(t.hours, {
          done: formatHours(totals.doneHours),
          total: formatHours(totals.hours),
        })}
      </p>
    </li>
  );
}

/** Спринты по группам: текущий, запланированные (ближний первым), закрытые (последний первым). */
export function SprintList({ sprints }: { sprints: SprintListItem[] }) {
  return (
    <div className="flex flex-col gap-6">
      {GROUPS.map(({ key, states }) => {
        const items = sprints.filter(({ state }) => states.includes(state));
        if (items.length === 0) return null;
        const id = `sprints-${key}`;
        return (
          <section key={key} aria-labelledby={id} className="flex flex-col gap-3">
            <h2 id={id} className="text-base font-semibold">
              {t.groups[key]}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {(key === "planned" ? items.toReversed() : items).map((sprint) => (
                <SprintCard key={sprint.id} sprint={sprint} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
