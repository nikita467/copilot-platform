import { daysBetween } from "@/lib/date";
import { fillTemplate } from "@/lib/fill-template";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import type { FunnelStep } from "@/modules/metrics/types";
import type { TaskListItem } from "@/modules/tasks/types";

const t = messages.Assistant.conversion;

type HypothesisText = { title: string; detail: string };

/**
 * Какие задачи связаны с оплатой и что каждая может значить. Порядок важен: от более вероятной
 * гипотезы к менее вероятной. Ищем по словам в названии: связи «метрика — задача» в базе нет.
 * `step` — на каком шаге воронки такая причина теряла бы людей.
 */
const HYPOTHESES: { stems: string[]; step: FunnelStep; text: HypothesisText }[] = [
  { stems: ["перевод"], step: "submitted", text: t.transfers },
  { stems: ["оплат"], step: "submitted", text: t.payment },
  { stems: ["платеж", "платёж"], step: "succeeded", text: t.processing },
];

/** Название подходит, если любое его слово начинается с одной из основ. */
export function matches(title: string, stems: string[]): boolean {
  const words = title.toLowerCase().split(/[^\p{L}]+/u);
  return words.some((word) => stems.some((stem) => word.startsWith(stem)));
}

export type Hypothesis = {
  text: HypothesisText;
  step: FunnelStep;
  task: TaskListItem;
  /** Что с задачей сейчас, готовой фразой. */
  state: string;
};

function describeState(task: TaskListItem, today: string): string {
  if (task.displayStatus !== "overdue") return t.state[task.displayStatus];
  const days = countLabel(
    daysBetween(task.dueDate ?? today, today),
    messages.Assistant.overdue.days,
  );
  return fillTemplate(t.state.overdue, { days });
}

/**
 * Незакрытые задачи, которые могли повлиять на оплату. Просроченные — первыми.
 * Одни и те же для ассистента, «Аналитика метрик» и сервиса «Объяснение аномалии».
 */
export function findHypotheses(tasks: TaskListItem[], today: string): Hypothesis[] {
  const open = tasks.filter((task) => task.status !== "done");
  const used = new Set<string>();
  const found = HYPOTHESES.flatMap(({ stems, step, text }) => {
    const task = open.find(({ id, title }) => !used.has(id) && matches(title, stems));
    if (!task) return [];
    used.add(task.id);
    return [{ text, step, task, state: describeState(task, today) }];
  });
  const isOverdue = ({ task }: Hypothesis) => task.displayStatus === "overdue";
  return [...found.filter(isOverdue), ...found.filter((item) => !isOverdue(item))];
}
