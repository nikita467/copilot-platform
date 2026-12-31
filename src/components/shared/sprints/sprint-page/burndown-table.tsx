import {
  CELL,
  HEAD_CELL,
  NUMBER_CELL,
  NUMBER_HEAD_CELL,
  SCROLL_REGION,
} from "@/components/shared/team/table-styles";
import { EMPTY_VALUE, formatDueDate, formatHours, formatNumber, formatWeekday } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { SprintBurndownDay } from "@/modules/sprints/types";

const t = messages.Sprints.sprint.burndown;

function NumberCell({ value, empty }: { value: string | null; empty: string }) {
  return (
    <td className={NUMBER_CELL}>
      {value ?? (
        <>
          <span aria-hidden>{EMPTY_VALUE}</span>
          <span className="sr-only">{empty}</span>
        </>
      )}
    </td>
  );
}

/** Те же числа, что на графике: их читает скринридер, и по ним видно точные часы. */
export function BurndownTable({ days }: { days: SprintBurndownDay[] }) {
  const hasUnestimated = days.some(({ left }) => left !== null && left.unestimated > 0);
  const columns = [
    t.columns.plan,
    t.columns.total,
    t.columns.planned,
    t.columns.added,
    ...(hasUnestimated ? [t.columns.unestimated] : []),
  ];
  return (
    // relative: невидимые подписи пустых ячеек остаются внутри прокрутки и не расширяют страницу.
    <div
      role="region"
      aria-label={t.tableRegion}
      tabIndex={0}
      className={cn(SCROLL_REGION, "relative")}
    >
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{t.caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={HEAD_CELL}>
              {t.columns.day}
            </th>
            {columns.map((name) => (
              <th key={name} scope="col" className={NUMBER_HEAD_CELL}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map(({ date, kind, plan, left }) => {
            const empty = kind === "closed" ? t.empty.closed : t.empty.future;
            const values = left && [
              formatHours(left.planned + left.added),
              formatHours(left.planned),
              formatHours(left.added),
              ...(hasUnestimated ? [formatNumber(left.unestimated)] : []),
            ];
            return (
              <tr key={date} className="border-t">
                <th scope="row" className={cn(CELL, "text-left font-medium whitespace-nowrap")}>
                  {formatWeekday(date)}, {formatDueDate(date)}
                  {kind === "today" && ` (${t.today})`}
                </th>
                <NumberCell value={plan === null ? null : formatHours(plan)} empty={t.empty.plan} />
                {columns.slice(1).map((name, index) => (
                  <NumberCell key={name} value={values?.[index] ?? null} empty={empty} />
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
