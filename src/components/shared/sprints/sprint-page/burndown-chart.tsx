import type { ReactNode } from "react";

import { SCROLL_REGION } from "@/components/shared/team/table-styles";
import { formatNumber, formatWeekday } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { SprintBurndownDay } from "@/modules/sprints/types";

const t = messages.Sprints.sprint.burndown;

const PLANNED = "bg-ring";
/** Штриховка, а не только другой цвет: части столбца различимы и без цвета. */
const ADDED =
  "border border-muted-foreground bg-[repeating-linear-gradient(135deg,var(--muted-foreground)_0_2px,transparent_2px_5px)]";
/** Обводка цвета карточки отделяет линию плана от столбца под ней. */
const PLAN = "h-0.5 bg-foreground ring-2 ring-card";

function LegendItem({ mark, children }: { mark: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden className={cn("w-4 shrink-0", mark)} />
      {children}
    </li>
  );
}

function Column({ day, max }: { day: SprintBurndownDay; max: number }) {
  const { left, plan, date, kind } = day;
  const total = left ? left.planned + left.added : 0;
  return (
    <li className="flex min-w-7 flex-1 flex-col text-center text-xs">
      <span className="h-6 tabular-nums">{left && formatNumber(total)}</span>
      <div className="relative h-48 border-b border-muted-foreground">
        {left && total > 0 && (
          <div
            className="absolute inset-x-0.5 bottom-0 mx-auto flex max-w-6 flex-col gap-0.5"
            style={{ height: `${(total / max) * 100}%` }}
          >
            {left.added > 0 && (
              <div className={cn("rounded-t-sm", ADDED)} style={{ flex: `${left.added} 0 0` }} />
            )}
            {left.planned > 0 && (
              <div
                className={cn(PLANNED, left.added === 0 && "rounded-t-sm")}
                style={{ flex: `${left.planned} 0 0` }}
              />
            )}
          </div>
        )}
        {plan !== null && (
          <div
            className={cn("absolute inset-x-0", PLAN)}
            style={{ bottom: `${(plan / max) * 100}%` }}
          />
        )}
      </div>
      <span
        className={cn(
          "mx-auto mt-2 flex flex-col rounded-md px-1",
          kind === "today" && "bg-secondary font-semibold text-secondary-foreground",
        )}
      >
        <span>{formatWeekday(date)}</span>
        <span className="tabular-nums">{Number(date.slice(8))}</span>
      </span>
    </li>
  );
}

/**
 * Столбцы — остаток на конец рабочего дня, ступенька — план на тот же день. Рисунок скрыт
 * от скринридера: те же числа стоят в таблице под ним. Длинный спринт листается вбок.
 */
export function BurndownChart({ days, max }: { days: SprintBurndownDay[]; max: number }) {
  const hasPlan = days.some(({ plan }) => plan !== null);
  const hasAdded = days.some(({ left }) => left !== null && left.added > 0);
  return (
    <div className="flex flex-col gap-4">
      <ul aria-label={t.legend.label} className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <LegendItem mark={cn("h-4 rounded-sm", PLANNED)}>{t.legend.planned}</LegendItem>
        {hasAdded && <LegendItem mark={cn("h-4 rounded-sm", ADDED)}>{t.legend.added}</LegendItem>}
        {hasPlan && <LegendItem mark={PLAN}>{t.legend.plan}</LegendItem>}
      </ul>
      <div role="region" aria-label={t.chartRegion} tabIndex={0} className={SCROLL_REGION}>
        <ul aria-hidden className="flex p-3">
          {days.map((day) => (
            <Column key={day.date} day={day} max={max} />
          ))}
        </ul>
      </div>
    </div>
  );
}
