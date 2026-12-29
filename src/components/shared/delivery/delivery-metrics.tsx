import { HourglassIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { fillTemplate } from "@/lib/fill-template";
import { formatHours } from "@/lib/format";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import type { DeliveryMetrics as Metrics } from "@/modules/delivery/types";

import { describeCycleTime, describeForecast, type MetricText } from "./describe-delivery";
import { VelocityTable } from "./velocity-table";

const t = messages.Delivery;

function MetricCard({ label, value, notes }: MetricText & { label: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2">
        <h3 className="text-sm text-muted-foreground">{label}</h3>
        <p className="text-3xl font-semibold tracking-tight text-heading tabular-nums">{value}</p>
        {notes.map((note) => (
          <p key={note} className="text-sm text-muted-foreground">
            {note}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}

/** Темп команды для Product Owner: прогноз, cycle time и velocity по неделям (ADR 0018). */
export function DeliveryMetrics({ metrics }: { metrics: Metrics }) {
  const { weeks, averageHours, cycleTime, forecast } = metrics;
  if (weeks.length === 0) {
    return (
      <EmptyState icon={HourglassIcon} title={t.emptyTitle} description={t.emptyDescription} />
    );
  }
  const unestimated = weeks.reduce((sum, week) => sum + week.unestimated, 0);

  return (
    <section aria-labelledby="delivery-title" className="flex flex-col gap-4">
      <h2 id="delivery-title" className="text-base font-semibold">
        {t.title}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <MetricCard label={t.forecast.label} {...describeForecast(forecast)} />
        <MetricCard label={t.cycleTime.label} {...describeCycleTime(cycleTime)} />
      </div>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <h3 className="text-base font-semibold">{t.velocity.label}</h3>
          <p className="text-sm text-muted-foreground">
            {fillTemplate(t.velocity.note, { hours: formatHours(averageHours) })}
            {unestimated > 0 && ` ${countLabel(unestimated, t.velocity.unestimated)}`}
          </p>
          <VelocityTable weeks={weeks} />
        </CardContent>
      </Card>
    </section>
  );
}
