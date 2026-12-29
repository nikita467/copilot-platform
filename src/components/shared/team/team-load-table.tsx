import { LoadLevelBadge } from "@/components/shared/team/load-level-badge";
import {
  CELL,
  HEAD_CELL,
  NUMBER_CELL,
  NUMBER_HEAD_CELL,
  SCROLL_REGION,
} from "@/components/shared/team/table-styles";
import { formatHours, formatPercent } from "@/lib/format";
import messages from "@/messages/ru.json";
import { getLoadLevel } from "@/modules/team/load";
import type { MemberLoad } from "@/modules/team/service";

const t = messages.Team;

/** Те же числа, что у полос, таблицей. */
export function TeamLoadTable({ load }: { load: MemberLoad[] }) {
  return (
    <div role="region" aria-label={t.scrollRegion} tabIndex={0} className={SCROLL_REGION}>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{t.tableCaption}</caption>
        <thead>
          <tr>
            <th scope="col" className={HEAD_CELL}>
              {t.columns.member}
            </th>
            <th scope="col" className={NUMBER_HEAD_CELL}>
              {t.columns.busy}
            </th>
            <th scope="col" className={NUMBER_HEAD_CELL}>
              {t.columns.capacity}
            </th>
            <th scope="col" className={NUMBER_HEAD_CELL}>
              {t.columns.percent}
            </th>
            <th scope="col" className={HEAD_CELL}>
              {t.columns.level}
            </th>
          </tr>
        </thead>
        <tbody>
          {load.map((member) => (
            <tr key={member.id} className="border-t">
              <th scope="row" className={`${CELL} text-left font-medium`}>
                {member.fullName}
              </th>
              <td className={NUMBER_CELL}>{formatHours(member.busyHours)}</td>
              <td className={NUMBER_CELL}>{formatHours(member.capacityHours)}</td>
              <td className={NUMBER_CELL}>{formatPercent(member.percent)}</td>
              <td className={CELL}>
                <LoadLevelBadge level={getLoadLevel(member)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
