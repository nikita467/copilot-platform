import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from "lucide-react";

import {
  describeChange,
  type ChangeDirection,
  type ChangeTone,
} from "@/components/shared/stat-card/describe-change";
import { Card, CardContent } from "@/components/ui/card";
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
type StatUnit = "number" | "percent";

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
  if (unit === "number") return percentFormat.format(change / 100);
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

type StatCardProps = {
  label: string;
  value: number;
  /** В чём значение. По умолчанию просто число. */
  unit?: StatUnit;
  /** Изменение к прошлому периоду: 12 — это +12%, а для unit="percent" — +12 п. п. */
  change?: number;
  /** В какую сторону изменение считается хорошим. По умолчанию рост. */
  goodDirection?: "up" | "down";
  /** Пояснение под цифрами: например, за какой период данные. */
  note?: string;
};

/** Карточка метрики: подпись, крупное число и, если есть, изменение к прошлому периоду. */
export function StatCard({
  label,
  value,
  unit = "number",
  change,
  goodDirection = "up",
  note,
}: StatCardProps) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-3xl font-semibold tracking-tight text-heading tabular-nums">
          {numberFormat.format(value)}
          {unit === "percent" && "%"}
        </p>
        {change !== undefined && (
          <ChangeLine change={change} unit={unit} goodDirection={goodDirection} />
        )}
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  );
}

type ChangeLineProps = { change: number; unit: StatUnit; goodDirection: "up" | "down" };

function ChangeLine({ change, unit, goodDirection }: ChangeLineProps) {
  const { direction, tone } = describeChange(change, goodDirection);
  const Icon = DIRECTION_ICON[direction];
  return (
    <p className={cn("flex items-center gap-1 text-sm font-medium", TONE_CLASS[tone])}>
      <Icon aria-hidden className="size-4" />
      <span aria-hidden>{formatChange(change, unit)}</span>
      <span className="sr-only">{describeForScreenReader(direction, change, unit)}</span>
    </p>
  );
}
