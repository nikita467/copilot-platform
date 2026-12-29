import {
  CELL,
  HEAD_CELL,
  NUMBER_CELL,
  NUMBER_HEAD_CELL,
} from "@/components/shared/team/table-styles";
import { shiftIsoDate } from "@/lib/date";
import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate, formatHours, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { VelocityWeek } from "@/modules/delivery/types";

const t = messages.Delivery.velocity;

/** На телефоне отступы меньше: иначе даты недели не помещаются в строку. */
const NARROW = "px-2 sm:px-4";

function describeWeek(weekStart: string): string {
  return fillTemplate(t.week, {
    from: formatDueDate(weekStart),
    to: formatDueDate(shiftIsoDate(weekStart, 6)),
  });
}

/** График и таблица сразу: полосы — украшение, те же числа стоят рядом текстом. */
export function VelocityTable({ weeks }: { weeks: VelocityWeek[] }) {
  const max = Math.max(1, ...weeks.map(({ hours }) => hours));
  return (
    <table className="w-full border-collapse text-sm">
      <caption className="sr-only">{t.caption}</caption>
      <thead>
        <tr>
          <th scope="col" className={cn(HEAD_CELL, NARROW)}>
            {t.columns.week}
          </th>
          <th scope="col" className={cn(HEAD_CELL, NARROW)}>
            {t.columns.hours}
          </th>
          <th scope="col" className={cn(NUMBER_HEAD_CELL, NARROW)}>
            {t.columns.tasks}
          </th>
        </tr>
      </thead>
      <tbody>
        {weeks.map(({ weekStart, hours, tasks }) => (
          <tr key={weekStart} className="border-t">
            <th scope="row" className={cn(CELL, NARROW, "text-left font-medium whitespace-nowrap")}>
              {describeWeek(weekStart)}
            </th>
            <td className={cn(CELL, NARROW, "w-full")}>
              <div className="flex items-center gap-3">
                <div aria-hidden className="hidden h-3 flex-1 rounded-full bg-muted sm:block">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(hours / max) * 100}%` }}
                  />
                </div>
                <span className="tabular-nums whitespace-nowrap sm:w-14 sm:text-right">
                  {formatHours(hours)}
                </span>
              </div>
            </td>
            <td className={cn(NUMBER_CELL, NARROW)}>{formatNumber(tasks)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
