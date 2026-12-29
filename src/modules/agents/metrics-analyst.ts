import { getWeekStart, toLocalIsoDate } from "@/lib/date";
import { withTransaction, type DbTransaction } from "@/lib/db/client";
import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate, formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import { findAgentByKey } from "@/modules/agents/repository";
import { answerConversionDrop } from "@/modules/assistant/answers/conversion-drop";
import type { AnswerItem, AssistantAnswer } from "@/modules/assistant/types";
import { can, type Actor } from "@/modules/auth/permissions";
import { describeAnomaly } from "@/modules/metrics/describe-anomaly";
import { getMetricChecks } from "@/modules/metrics/service";
import type { MetricCheck } from "@/modules/metrics/types";
import {
  linkNotificationsToProposal,
  notifyProductManagersOnce,
} from "@/modules/notifications/service";
import { saveSuggestionsInTransaction } from "@/modules/proposals/service";
import { getBacklog, getTaskList } from "@/modules/tasks/service";

// Агент «Аналитик метрик». Сам в базу не пишет: уведомление создаёт сервис уведомлений,
// предложение — сервис предложений, а задачу изменит только человек, который его подтвердит.

const t = messages.Agents.metricsCheck;

export type MetricsCheckResult =
  /** Проверку запускает только владелец. */
  | { outcome: "forbidden" }
  | { outcome: "paused" }
  /** Свежих данных или истории мало: сказать «всё в порядке» было бы неправдой. */
  | { outcome: "no_data" }
  | { outcome: "no_anomaly" }
  /** Аномалии есть. `isNew` — хотя бы об одной сообщили сейчас; false — обо всех уже сообщали. */
  | { outcome: "anomaly"; isNew: boolean; anomalies: MetricCheck[] };

function describeDetails(anomaly: MetricCheck, hypothesis: AnswerItem | undefined): string {
  const details = fillTemplate(t.body, {
    day: formatDueDate(anomaly.day),
    points: formatNumber(Math.abs(anomaly.change ?? 0)),
  });
  if (!hypothesis?.task) return details;
  return `${details} ${fillTemplate(t.hypothesis, { hypothesis: hypothesis.title, task: hypothesis.task.title })}`;
}

/** Гипотезы и предложение умеем собирать только для конверсии платежей. */
const isPaymentConversion = ({ product, key }: MetricCheck) =>
  product === "payments" && key === "conversion";

/** Сообщает об одной аномалии. false — на этой неделе о ней уже сообщали. */
async function reportAnomaly(
  tx: DbTransaction,
  anomaly: MetricCheck,
  answer: AssistantAnswer,
  memberId: string,
): Promise<boolean> {
  const explained = isPaymentConversion(anomaly);
  const suggestions = explained ? answer.suggestions : [];
  const hypothesis = explained ? answer.sections[0]?.items[0] : undefined;
  const notificationIds = await notifyProductManagersOnce(tx, {
    type: "metric_drop",
    title: describeAnomaly(anomaly),
    body: describeDetails(anomaly, hypothesis),
    taskId: suggestions[0]?.task.id ?? null,
    dedupeKey: `metric_drop:${anomaly.product}:${anomaly.key}:${getWeekStart(anomaly.day)}`,
  });
  if (notificationIds.length === 0) return false;

  const { proposals } = await saveSuggestionsInTransaction(tx, suggestions, memberId);
  const [proposal] = proposals;
  if (proposal) await linkNotificationsToProposal(tx, notificationIds, proposal.id);
  return true;
}

/**
 * Проверяет метрики по тому же правилу, что и баннер на дашборде (ADR 0020). Об одной метрике
 * сообщает раз в неделю: повторная или одновременная проверка ничего не создаёт, даже если
 * предложение уже отклонили.
 * `actor` — человек, который запустил проверку. Нужно право agents.manage.
 */
export async function runMetricsCheck(now: Date, actor: Actor): Promise<MetricsCheckResult> {
  if (!can(actor.role, "agents.manage")) return { outcome: "forbidden" };
  const today = toLocalIsoDate(now);
  const [checks, { items: tasks }, backlog] = await Promise.all([
    getMetricChecks(today),
    getTaskList({ status: "all", sort: "due", today }),
    getBacklog(),
  ]);
  const anomalies = checks.filter(({ isAnomaly }) => isAnomaly);

  return withTransaction(async (tx) => {
    const agent = await findAgentByKey(tx, "metrics_analyst");
    if (agent?.status !== "active") return { outcome: "paused" };
    if (checks.every(({ usual }) => usual === null)) return { outcome: "no_data" };
    if (anomalies.length === 0) return { outcome: "no_anomaly" };

    const answer = answerConversionDrop({ checks, tasks, backlog, today });
    let isNew = false;
    for (const anomaly of anomalies) {
      if (await reportAnomaly(tx, anomaly, answer, actor.memberId)) isNew = true;
    }
    return { outcome: "anomaly", isNew, anomalies };
  });
}
