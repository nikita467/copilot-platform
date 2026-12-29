import { fillTemplate } from "@/lib/fill-template";
import { formatDays, formatHours } from "@/lib/format";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import type { CycleTime, Forecast } from "@/modules/delivery/types";

const t = messages.Delivery;

export type MetricText = { value: string; notes: string[] };

export function describeCycleTime(cycleTime: CycleTime | null): MetricText {
  if (cycleTime === null) return { value: t.noValue, notes: [t.cycleTime.empty] };
  return {
    value: formatDays(cycleTime.medianDays),
    notes: [t.cycleTime.note, countLabel(cycleTime.count, t.cycleTime.basedOn)],
  };
}

function describeRange(from: number, to: number | null): string {
  if (to === null) return countLabel(from, t.forecast.atLeast);
  const upper = countLabel(to, t.forecast.weeks);
  return from === to ? upper : `${from}–${upper}`;
}

export function describeForecast(forecast: Forecast): MetricText {
  if (forecast.kind !== "range") {
    return { value: t.noValue, notes: [t.forecast.reasons[forecast.kind]] };
  }
  const { from, to, remainingHours, unestimated } = forecast;
  const notes = [
    fillTemplate(t.forecast.remaining, { hours: formatHours(remainingHours) }),
    t.forecast.assumption,
  ];
  if (unestimated > 0) notes.push(countLabel(unestimated, t.forecast.unestimated));
  return { value: describeRange(from, to), notes };
}
