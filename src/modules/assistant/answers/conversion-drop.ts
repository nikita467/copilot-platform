import { daysBetween } from "@/lib/date";
import { fillTemplate } from "@/lib/fill-template";
import { formatNumber, formatRice } from "@/lib/format";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import type { AnswerItem, AssistantAnswer, AssistantSuggestion } from "@/modules/assistant/types";
import { detectDrop } from "@/modules/metrics/detect-drop";
import type { MetricTrend } from "@/modules/metrics/types";
import { calculateRiceScore } from "@/modules/tasks/rice";
import { RICE_IMPACT_VALUES } from "@/modules/tasks/task-limits";
import type { BacklogItem, TaskListItem } from "@/modules/tasks/types";

const t = messages.Assistant.conversion;

/**
 * Какие задачи связаны с оплатой и что каждая может значить. Порядок важен: от более вероятной
 * гипотезы к менее вероятной. Ищем по словам в названии: связи «метрика — задача» в базе нет.
 */
const HYPOTHESES = [
  { stems: ["перевод"], text: t.transfers },
  { stems: ["оплат"], text: t.payment },
  { stems: ["платеж", "платёж"], text: t.processing },
];

/** Название подходит, если любое его слово начинается с одной из основ. */
function matches(title: string, stems: string[]): boolean {
  const words = title.toLowerCase().split(/[^\p{L}]+/u);
  return words.some((word) => stems.some((stem) => word.startsWith(stem)));
}

type Hypothesis = { text: { title: string; detail: string }; task: TaskListItem; state: string };

function describeState(task: TaskListItem, today: string): string {
  if (task.displayStatus !== "overdue") return t.state[task.displayStatus];
  const days = countLabel(
    daysBetween(task.dueDate ?? today, today),
    messages.Assistant.overdue.days,
  );
  return fillTemplate(t.state.overdue, { days });
}

/** Незакрытые задачи, которые могли повлиять на оплату. Просроченные — первыми. */
function findHypotheses(tasks: TaskListItem[], today: string): Hypothesis[] {
  const open = tasks.filter((task) => task.status !== "done");
  const used = new Set<string>();
  const found = HYPOTHESES.flatMap(({ stems, text }) => {
    const task = open.find(({ id, title }) => !used.has(id) && matches(title, stems));
    if (!task) return [];
    used.add(task.id);
    return [{ text, task, state: describeState(task, today) }];
  });
  const isOverdue = ({ task }: Hypothesis) => task.displayStatus === "overdue";
  return [...found.filter(isOverdue), ...found.filter((item) => !isOverdue(item))];
}

/** Это уже высокое влияние: выше не поднимаем, иначе каждый новый вопрос поднимал бы ещё на ступень. */
const HIGH_IMPACT = 2;

/**
 * Поднять приоритет — это поднять влияние в RICE на одну ступень. Подходит первая из гипотез,
 * чью задачу ещё не начали и оценили, а влияние ещё не высокое.
 */
function suggestPriority(hypotheses: Hypothesis[], backlog: BacklogItem[]): AssistantSuggestion[] {
  for (const { task, state } of hypotheses) {
    const item = backlog.find(({ id }) => id === task.id);
    if (!item || item.rice.score === null) continue;
    const step = RICE_IMPACT_VALUES.findIndex((value) => value === item.rice.impact);
    const fromImpact = RICE_IMPACT_VALUES[step];
    const toImpact = RICE_IMPACT_VALUES[step + 1];
    if (step === -1 || toImpact === undefined || toImpact > HIGH_IMPACT) continue;

    const reason = fillTemplate(t.raiseReason, {
      state,
      fromImpact: formatNumber(fromImpact),
      toImpact: formatNumber(toImpact),
      fromScore: formatRice(item.rice.score),
      toScore: formatRice(calculateRiceScore({ ...item.rice, impact: toImpact })),
    });
    const title = fillTemplate(t.raise, { task: task.title });
    const ref = { id: task.id, title: task.title };
    return [{ kind: "raise_priority", title, reason, task: ref, fromImpact, toImpact }];
  }
  return [];
}

function toItem({ text, task, state }: Hypothesis): AnswerItem {
  return {
    title: text.title,
    detail: `${text.detail} ${state}`,
    task: { id: task.id, title: task.title },
  };
}

type ConversionData = {
  trend: MetricTrend | null;
  tasks: TaskListItem[];
  backlog: BacklogItem[];
  /** YYYY-MM-DD, от неё считается опоздание. */
  today: string;
};

/**
 * «Почему упала конверсия?» — цифры из метрик и гипотезы по задачам из базы.
 * Той же функцией пользуется «Аналитик метрик»: так он и ассистент не разойдутся.
 */
export function answerConversionDrop(data: ConversionData): AssistantAnswer {
  const { trend, tasks, backlog, today } = data;
  const base = { mode: "demo", sections: [], suggestions: [] } as const;
  if (trend === null) return { ...base, sections: [], suggestions: [], summary: t.noData };

  const drop = detectDrop(trend);
  if (drop === null) {
    const summary =
      trend.previous === null
        ? fillTemplate(t.onlyOneWeek, { to: formatNumber(trend.latest.value) })
        : fillTemplate(t.noDrop, {
            from: formatNumber(trend.previous.value),
            to: formatNumber(trend.latest.value),
          });
    return { ...base, sections: [], suggestions: [], summary };
  }

  const hypotheses = findHypotheses(tasks, today);
  const report = tasks.find((task) => task.status !== "done" && matches(task.title, ["конверси"]));
  const next: AnswerItem = {
    title: t.report,
    detail: t.reportDetail,
    task: report && { id: report.id, title: report.title },
  };
  return {
    mode: "demo",
    summary: fillTemplate(hypotheses.length > 0 ? t.summary : t.summaryNoTasks, {
      from: formatNumber(drop.from),
      to: formatNumber(drop.to),
      points: formatNumber(drop.points),
    }),
    sections: [
      ...(hypotheses.length > 0
        ? [{ title: t.list, ordered: true, items: hypotheses.map(toItem) }]
        : []),
      { title: t.next, items: [next] },
    ],
    suggestions: suggestPriority(hypotheses, backlog),
    note: t.note,
  };
}
