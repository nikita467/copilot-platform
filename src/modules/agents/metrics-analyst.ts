import { toLocalIsoDate } from "@/lib/date";
import { withTransaction } from "@/lib/db/client";
import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate, formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import { findAgentByKey } from "@/modules/agents/repository";
import { answerConversionDrop } from "@/modules/assistant/answers/conversion-drop";
import type { AnswerItem } from "@/modules/assistant/types";
import { can, type Actor } from "@/modules/auth/permissions";
import { detectDrop } from "@/modules/metrics/detect-drop";
import { getMetricTrend } from "@/modules/metrics/service";
import type { MetricDrop } from "@/modules/metrics/types";
import {
  linkNotificationsToProposal,
  notifyProductManagersOnce,
} from "@/modules/notifications/service";
import { saveSuggestionsInTransaction } from "@/modules/proposals/service";
import { getBacklog, getTaskList } from "@/modules/tasks/service";

// Агент «Аналитик метрик». Сам в базу не пишет: уведомление создаёт сервис уведомлений,
// предложение — сервис предложений, а задачу изменит только человек, который его подтвердит.

const METRIC = "payment_conversion";
const t = messages.Agents.metricsCheck;

export type MetricsCheckResult =
  /** Проверку запускает только владелец. */
  | { outcome: "forbidden" }
  | { outcome: "paused" }
  | { outcome: "no_drop" }
  /** Падение есть. `isNew` — сообщили сейчас; false — уже сообщали раньше. */
  | { outcome: "drop"; isNew: boolean; drop: MetricDrop };

export function describeDrop(drop: MetricDrop): string {
  return fillTemplate(t.title, { from: formatNumber(drop.from), to: formatNumber(drop.to) });
}

function describeDetails(drop: MetricDrop, hypothesis: AnswerItem | undefined): string {
  const points = fillTemplate(t.body, {
    week: formatDueDate(drop.weekStart),
    points: formatNumber(drop.points),
  });
  if (!hypothesis?.task) return points;
  return `${points} ${fillTemplate(t.hypothesis, { hypothesis: hypothesis.title, task: hypothesis.task.title })}`;
}

/**
 * Проверяет конверсию оплаты. О падении сообщает один раз: повторная или одновременная проверка
 * той же недели ничего не создаёт, даже если предложение уже отклонили.
 * `actor` — человек, который запустил проверку. Нужно право agents.manage.
 */
export async function runMetricsCheck(now: Date, actor: Actor): Promise<MetricsCheckResult> {
  if (!can(actor.role, "agents.manage")) return { outcome: "forbidden" };
  const today = toLocalIsoDate(now);
  const [trend, { items: tasks }, backlog] = await Promise.all([
    getMetricTrend(METRIC),
    getTaskList({ status: "all", sort: "due", today }),
    getBacklog(),
  ]);
  const drop = detectDrop(trend);

  return withTransaction(async (tx) => {
    const agent = await findAgentByKey(tx, "metrics_analyst");
    if (agent?.status !== "active") return { outcome: "paused" };
    if (drop === null) return { outcome: "no_drop" };

    const { sections, suggestions } = answerConversionDrop({ trend, tasks, backlog, today });
    const [hypothesis] = sections[0]?.items ?? [];
    const notificationIds = await notifyProductManagersOnce(tx, {
      type: "metric_drop",
      title: describeDrop(drop),
      body: describeDetails(drop, hypothesis),
      taskId: suggestions[0]?.task.id ?? null,
      dedupeKey: `metric_drop:${METRIC}:${drop.weekStart}`,
    });
    if (notificationIds.length === 0) return { outcome: "drop", isNew: false, drop };

    const { proposals } = await saveSuggestionsInTransaction(tx, suggestions, actor.memberId);
    const [proposal] = proposals;
    if (proposal) await linkNotificationsToProposal(tx, notificationIds, proposal.id);
    return { outcome: "drop", isNew: true, drop };
  });
}
