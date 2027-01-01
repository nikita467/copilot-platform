import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate, formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import { toAnomalyCaseDraft } from "@/modules/ai-services/anomaly-case-draft";
import type { AiServiceOutput } from "@/modules/ai-services/runner";
import { toReassignSuggestion } from "@/modules/assistant/answers/overload";
import { findHypotheses, type Hypothesis } from "@/modules/assistant/conversion-hypotheses";
import { suggestReassignments, type Reassignment } from "@/modules/assistant/suggest-reassignment";
import { describeAnomaly } from "@/modules/metrics/describe-anomaly";
import type {
  ExplainedAnomaly,
  FunnelLoss,
  FunnelStep,
  MetricCheck,
} from "@/modules/metrics/types";
import type { BacklogItem, TaskListItem } from "@/modules/tasks/types";
import { isOverloaded } from "@/modules/team/load";
import type { MemberLoad } from "@/modules/team/service";

const t = messages.AnomalyExplanation;

type Section = AiServiceOutput["sections"][number];

export type AnomalyData = {
  checks: MetricCheck[];
  anomalies: ExplainedAnomaly[];
  tasks: TaskListItem[];
  backlog: BacklogItem[];
  load: MemberLoad[];
  /** YYYY-MM-DD, от неё считается опоздание. */
  today: string;
};

const answer = (summary: string): AiServiceOutput => ({
  mode: "demo",
  note: t.note,
  summary,
  sections: [],
});

function describeStep({ step, value, usual, lost }: FunnelLoss["steps"][number], isMain: boolean) {
  const text = fillTemplate(t.step[step], {
    value: formatNumber(value),
    usual: formatNumber(usual),
  });
  if (!isMain || lost <= 0) return text;
  return `${text} ${fillTemplate(t.lost, { points: formatNumber(lost) })}`;
}

function toLossSection({ check, funnel }: ExplainedAnomaly): Section {
  return {
    title: fillTemplate(t.loss, {
      product: messages.ProductMetrics.products[check.product],
      metric: messages.MetricAnomaly.metrics[check.key],
    }),
    items: funnel
      ? funnel.steps.map((step) => describeStep(step, step.step === funnel.main))
      : [t.noFunnel],
  };
}

/** Гипотезы подобраны только для платежей: на этих шагах воронки они что-то объясняют. */
const getPaymentStep = ({ check, funnel }: ExplainedAnomaly): FunnelStep | null =>
  check.product === "payments" && funnel ? funnel.main : null;

const getPaymentSteps = (anomalies: ExplainedAnomaly[]): Set<FunnelStep> =>
  new Set(anomalies.flatMap((anomaly) => getPaymentStep(anomaly) ?? []));

/** В разбор попадают только гипотезы о его аномалии, без менее вероятных. */
const toCaseDraft = (anomaly: ExplainedAnomaly, hypotheses: Hypothesis[]) =>
  toAnomalyCaseDraft({
    check: anomaly.check,
    loss: toLossSection(anomaly).items,
    hypotheses: hypotheses
      .filter(({ step }) => step === getPaymentStep(anomaly))
      .map(describeHypothesis),
  });

const describeHypothesis = ({ text, task, state }: Hypothesis): string =>
  fillTemplate(t.hypothesis, {
    title: text.title,
    detail: text.detail,
    task: task.title,
    name: task.assigneeName ?? messages.Assistant.unassigned,
    state,
  });

function toHypothesisSection(fitting: Hypothesis[], other: Hypothesis[]): Section {
  const items = fitting.map(describeHypothesis);
  const unlikely = other.map(({ text }) => fillTemplate(t.unlikely, { title: text.title }));
  return {
    title: t.hypotheses,
    items: [...(items.length > 0 ? items : [t.noHypotheses]), ...unlikely],
  };
}

type Relief = { hypothesis: Hypothesis; move: Reassignment };

/**
 * Если исполнитель задачи из гипотезы перегружен, предлагаем снять с него другую задачу.
 * Сами задачи из гипотез не отдаём: их и нужно успеть сделать.
 */
function findRelief(hypotheses: Hypothesis[], { load, backlog }: AnomalyData): Relief | null {
  const related = new Set(hypotheses.map(({ task }) => task.id));
  const movable = backlog.filter(({ id }) => !related.has(id));
  for (const hypothesis of hypotheses) {
    const donor = load.find(({ id }) => id === hypothesis.task.assigneeId);
    if (!donor || !isOverloaded(donor)) continue;
    // Первым в списке: иначе проценты учли бы чужие передачи, которых мы не предлагаем.
    const team = [donor, ...load.filter((member) => member !== donor)];
    const move = suggestReassignments(team, movable).find(({ from }) => from.id === donor.id);
    if (move) return { hypothesis, move };
  }
  return null;
}

function toNextSection(anomalies: ExplainedAnomaly[], relief: Relief | null): Section {
  const checks = anomalies.map(({ check, funnel }) =>
    fillTemplate(t.check[funnel?.main ?? "none"], { day: formatDueDate(check.day) }),
  );
  const items = [...new Set(checks)];
  if (relief) {
    const { hypothesis, move } = relief;
    items.push(
      fillTemplate(t.reassign, {
        hypothesis: hypothesis.task.title,
        name: move.from.name,
        percent: move.from.before,
        task: move.task.title,
      }),
    );
  }
  return { title: t.next, items };
}

/**
 * Объяснение аномалии (ADR 0021): на каком шаге потеря, какие задачи могут быть связаны
 * и что сделать. Причину не называет: по этим данным её не доказать.
 */
export function explainAnomaly(data: AnomalyData): AiServiceOutput {
  const { checks, anomalies, tasks, today } = data;
  if (checks.length === 0) return answer(t.noData);
  if (checks.every(({ usual }) => usual === null)) return answer(t.littleHistory);
  if (anomalies.length === 0) return answer(t.noAnomaly);

  const steps = getPaymentSteps(anomalies);
  const hypotheses = steps.size > 0 ? findHypotheses(tasks, today) : [];
  const fitting = hypotheses.filter(({ step }) => steps.has(step));
  const other = hypotheses.filter(({ step }) => !steps.has(step));
  const relief = findRelief(fitting, data);

  const summary = anomalies.map(({ check, funnel }) =>
    fillTemplate(t.summary, {
      line: describeAnomaly(check),
      day: formatDueDate(check.day),
      main: funnel ? t.main[funnel.main] : t.noFunnel,
    }),
  );
  return {
    ...answer(summary.join(" ")),
    sections: [
      ...anomalies.map(toLossSection),
      toHypothesisSection(fitting, other),
      toNextSection(anomalies, relief),
    ],
    caseDrafts: anomalies.map((anomaly) => toCaseDraft(anomaly, hypotheses)),
    suggestions: relief ? [toReassignSuggestion(relief.move)] : [],
  };
}
