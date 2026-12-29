import { ChangeLine, type StatUnit } from "@/components/shared/stat-card/change-line";
import type { GoodDirection } from "@/components/shared/stat-card/describe-change";
import { Card, CardContent } from "@/components/ui/card";

const numberFormat = new Intl.NumberFormat("ru-RU");
type StatCardProps = {
  label: string;
  value: number;
  /** В чём значение. По умолчанию просто число. */
  unit?: StatUnit;
  /** Изменение к прошлому периоду: 12 — это +12%, а для unit="percent" — +12 п. п. */
  change?: number;
  /** В какую сторону изменение считается хорошим. По умолчанию рост. */
  goodDirection?: GoodDirection;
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
