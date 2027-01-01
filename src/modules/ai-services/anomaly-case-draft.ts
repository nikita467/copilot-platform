import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AnomalyCaseDraft } from "@/modules/knowledge/anomaly-case";
import { describeAnomaly, describeAnomalyRef } from "@/modules/metrics/describe-anomaly";
import type { MetricCheck } from "@/modules/metrics/types";

const t = messages.AnomalyExplanation.case;

type DraftParts = { check: MetricCheck; loss: string[]; hypotheses: string[] };

const toList = (title: string, items: string[]) =>
  [title, ...items.map((item) => `— ${item}`)].join("\n");

/**
 * Заготовка разбора: что случилось, где потеря и возможные причины с пометкой, что они не доказаны.
 * «Что сделали» и «Результат» не заполняем: этого по данным не узнать.
 */
export function toAnomalyCaseDraft({ check, loss, hypotheses }: DraftParts): AnomalyCaseDraft {
  const { product, key, day } = check;
  const name = describeAnomalyRef(check);
  return {
    anomaly: { product, key, day },
    title: fillTemplate(t.title, { anomaly: name.charAt(0).toLowerCase() + name.slice(1) }),
    problem: [
      fillTemplate(t.problem, { line: describeAnomaly(check), day: formatDueDate(day) }),
      toList(t.loss, loss),
      ...(hypotheses.length > 0 ? [toList(t.hypotheses, hypotheses)] : []),
    ].join("\n\n"),
  };
}
