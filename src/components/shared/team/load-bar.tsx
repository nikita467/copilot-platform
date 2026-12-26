import { getLoadLevelLabel } from "@/components/shared/team/load-level-badge";
import { fillTemplate } from "@/lib/fill-template";
import { formatHours, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { getLoadLevel, type LoadLevel } from "@/modules/team/load";
import type { MemberLoad } from "@/modules/team/service";

const t = messages.Team;

const FILL: Record<LoadLevel, string> = {
  normal: "bg-success",
  attention: "bg-warning",
  overload: "bg-destructive",
};

/** «38 ч из 30 ч». */
export function describeHours({ busyHours, capacityHours }: MemberLoad): string {
  return fillTemplate(t.hours, {
    busy: formatHours(busyHours),
    capacity: formatHours(capacityHours),
  });
}

/** Конец шкалы в процентах, общий для всех полос: иначе их длины нельзя сравнивать. */
export function getScaleMax(load: MemberLoad[]): number {
  return Math.max(100, ...load.map(({ percent }) => percent ?? 0));
}

type LoadBarProps = { member: MemberLoad; scaleMax: number };

/** Полоса нагрузки с чертой на 100%: перегруз выходит за черту. Без нормы полосы нет. */
export function LoadBar({ member, scaleMax }: LoadBarProps) {
  const level = getLoadLevel(member);
  if (member.percent === null || level === null) return null;

  return (
    <div
      role="meter"
      aria-label={fillTemplate(t.meterLabel, { name: member.fullName })}
      aria-valuemin={0}
      aria-valuemax={scaleMax}
      aria-valuenow={member.percent}
      aria-valuetext={fillTemplate(t.meterValue, {
        percent: formatPercent(member.percent),
        hours: describeHours(member),
        level: getLoadLevelLabel(level),
      })}
      className="relative h-3 rounded-full bg-muted"
    >
      <div
        className={cn("h-full rounded-full", FILL[level])}
        style={{ width: `${(member.percent / scaleMax) * 100}%` }}
      />
      <div
        className="absolute -inset-y-1 w-0.5 -translate-x-full bg-foreground"
        style={{ left: `${(100 / scaleMax) * 100}%` }}
      />
    </div>
  );
}
