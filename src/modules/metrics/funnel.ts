import { getUsualHistory, median } from "@/modules/metrics/anomaly";
import type { DailyTotals, FunnelLoss, FunnelStep, MetricCheck } from "@/modules/metrics/types";

// На каком шаге потеря (ADR 0021). Чистые функции: без базы, их легко проверить тестами.

type StepShares = Record<FunnelStep, number>;

const round = (value: number) => Number(value.toFixed(1)) + 0;

/** Доли шагов: отправили из открывших и прошло из отправленных. null — делить не на что. */
function getShares({ opened, submitted, succeeded }: DailyTotals): StepShares | null {
  if (opened === 0 || submitted === 0) return null;
  return { submitted: submitted / opened, succeeded: succeeded / submitted };
}

/**
 * Раскладывает ухудшение конверсии или отказов по шагам воронки. Конверсия — произведение двух
 * долей, поэтому её падение делится на две части, и в сумме они дают всё падение.
 * null — метрика не про воронку или данных не хватает.
 */
export function explainFunnel(days: DailyTotals[], check: MetricCheck): FunnelLoss | null {
  if (check.key !== "conversion" && check.key !== "failed") return null;
  const byDay = new Map(
    days.filter(({ product }) => product === check.product).map((row) => [row.day, row] as const),
  );
  const sharesOn = (day: string) => {
    const totals = byDay.get(day);
    return totals ? getShares(totals) : null;
  };
  const now = sharesOn(check.day);
  const history = getUsualHistory(check.day).flatMap((day) => sharesOn(day) ?? []);
  if (now === null || history.length === 0) return null;

  const usual: StepShares = {
    submitted: median(history.map(({ submitted }) => submitted)),
    succeeded: median(history.map(({ succeeded }) => succeeded)),
  };
  const lost: StepShares = {
    submitted: (usual.submitted - now.submitted) * usual.succeeded * 100,
    succeeded: now.submitted * (usual.succeeded - now.succeeded) * 100,
  };
  const toStep = (step: FunnelStep) => ({
    step,
    value: round(now[step] * 100),
    usual: round(usual[step] * 100),
    lost: round(lost[step]),
  });
  // Отказ — это всегда второй шаг: операцию отправили, но она не прошла.
  const isRefusal = check.key === "failed" || lost.succeeded > lost.submitted;
  return {
    steps: [toStep("submitted"), toStep("succeeded")],
    main: isRefusal ? "succeeded" : "submitted",
  };
}
