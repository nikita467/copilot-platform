import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from "lucide-react";

import {
  describeChange,
  type ChangeDirection,
  type ChangeTone,
  type GoodDirection,
} from "@/components/shared/stat-card/describe-change";
import { fillTemplate } from "@/lib/fill-template";
import { formatPoints } from "@/lib/format";
import { countLabel } from "@/lib/plural";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.StatCard;

const numberFormat = new Intl.NumberFormat("ru-RU");
const percentFormat = new Intl.NumberFormat("ru-RU", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/** number — число и изменение в процентах; percent — проценты и изменение в процентных пунктах. */
export type StatUnit = "number" | "percent";

/**
 * С какого изменения показывать красный и зелёный (ADR 0019). 2% сопоставимы с одним процентным
 * пунктом: при конверсии около 60% это почти одно и то же.
 */
const MIN_NOTABLE: Record<StatUnit, number> = { percent: 1, number: 2 };

const DIRECTION_ICON = { up: ArrowUpIcon, down: ArrowDownIcon, flat: MinusIcon };

const TONE_CLASS: Record<ChangeTone, string> = {
  good: "text-success",
  bad: "text-destructive",
  neutral: "text-muted-foreground",
};

/** «11 процентных пунктов», а для дробных — «5,5 процентного пункта». */
function describePoints(points: number): string {
  if (Number.isInteger(points)) return countLabel(points, t.points);
  return fillTemplate(t.points.fraction, { count: numberFormat.format(points) });
}

function formatChange(change: number, unit: StatUnit): string {
  // Настоящий минус, как и в процентных пунктах.
  if (unit === "number") return percentFormat.format(change / 100).replace("-", "−");
  return formatPoints(change);
}

function describeForScreenReader(
  direction: ChangeDirection,
  change: number,
  unit: StatUnit,
): string {
  const size = Math.abs(change);
  const absolute = unit === "percent" ? describePoints(size) : percentFormat.format(size / 100);
  return t[direction].replace("{change}", absolute);
}

type ChangeLineProps = { change: number; unit: StatUnit; goodDirection: GoodDirection };

/** Изменение к прошлому периоду: стрелка, число и полная фраза для скринридера. */
export function ChangeLine({ change, unit, goodDirection }: ChangeLineProps) {
  const { direction, tone } = describeChange(change, goodDirection, MIN_NOTABLE[unit]);
  const Icon = DIRECTION_ICON[direction];
  return (
    <p className={cn("flex items-center gap-1 text-sm font-medium", TONE_CLASS[tone])}>
      <Icon aria-hidden className="size-4" />
      <span aria-hidden>{formatChange(change, unit)}</span>
      <span className="sr-only">{describeForScreenReader(direction, change, unit)}</span>
    </p>
  );
}
