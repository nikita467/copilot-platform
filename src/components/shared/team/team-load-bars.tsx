import Link from "next/link";

import { describeHours, getScaleMax, LoadBar } from "@/components/shared/team/load-bar";
import { LoadLevelBadge } from "@/components/shared/team/load-level-badge";
import { formatPercent } from "@/lib/format";
import { getLoadLevel } from "@/modules/team/load";
import type { MemberLoad } from "@/modules/team/service";

/** Полосы нагрузки всей команды. Имя ведёт на страницу участника. */
export function TeamLoadBars({ load }: { load: MemberLoad[] }) {
  const scaleMax = getScaleMax(load);
  return (
    <ul className="flex flex-col gap-5">
      {load.map((member) => (
        <li key={member.id} className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <Link
              href={`/team/${member.id}`}
              className="rounded-sm font-medium text-heading underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
            >
              {member.fullName}
            </Link>
            <LoadLevelBadge level={getLoadLevel(member)} />
            <span className="ml-auto tabular-nums">
              {describeHours(member)} · {formatPercent(member.percent)}
            </span>
          </div>
          <LoadBar member={member} scaleMax={scaleMax} />
        </li>
      ))}
    </ul>
  );
}
