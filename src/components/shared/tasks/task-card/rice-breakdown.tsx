import { formatNumber, formatPercent, formatRice, formatWeeks } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { TaskCard } from "@/modules/tasks/types";

const t = messages.TaskCard.rice;

const HEADING_ID = "task-rice";

/** Четыре составляющие RICE и итог. Если оценка неполная — итога нет, есть подсказка. */
export function RiceBreakdown({ rice }: { rice: TaskCard["rice"] }) {
  const parts = [
    { label: t.reach, value: formatNumber(rice.reach) },
    { label: t.impact, value: formatNumber(rice.impact) },
    { label: t.confidence, value: formatPercent(rice.confidence) },
    { label: t.effort, value: formatWeeks(rice.effort) },
  ];

  return (
    <section
      aria-labelledby={HEADING_ID}
      className="flex flex-col gap-4 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <div className="flex flex-col gap-1">
        <h3 id={HEADING_ID} className="text-base font-semibold">
          {t.title}
        </h3>
        <p className="text-sm text-muted-foreground">{t.formula}</p>
      </div>

      <dl className="flex flex-col divide-y">
        {parts.map(({ label, value }) => (
          <div key={label} className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt>{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-4 pt-4">
          <dt className="font-semibold">{t.score}</dt>
          <dd className="text-xl font-semibold tabular-nums">{formatRice(rice.score)}</dd>
        </div>
      </dl>

      {rice.score === null && <p className="text-sm text-muted-foreground">{t.notRated}</p>}
    </section>
  );
}
