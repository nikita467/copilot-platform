import { toLocalIsoDate } from "@/lib/date";
import { explainAnomaly } from "@/modules/ai-services/explain-anomaly";
import type { AiServiceOutput } from "@/modules/ai-services/runner";
import { getExplainedAnomalies } from "@/modules/metrics/service";
import { getBacklog, getTaskList } from "@/modules/tasks/service";
import { getTeamLoad } from "@/modules/team/service";

/** Собирает данные для объяснения аномалии. Только читает (ADR 0006). */
export async function runAnomalyExplanation(now: Date): Promise<AiServiceOutput> {
  const today = toLocalIsoDate(now);
  const [metrics, { items: tasks }, backlog, load] = await Promise.all([
    getExplainedAnomalies(today),
    getTaskList({ status: "all", sort: "due", today }),
    getBacklog(),
    getTeamLoad(),
  ]);
  return explainAnomaly({ ...metrics, tasks, backlog, load, today });
}
