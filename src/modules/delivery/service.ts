import { listTaskStatusChanges } from "@/modules/audit/service";
import { calculateDelivery } from "@/modules/delivery/calculate";
import type { DeliveryMetrics } from "@/modules/delivery/types";
import { getTaskList } from "@/modules/tasks/service";

/**
 * Темп команды: velocity, cycle time и прогноз (ADR 0018). `today` — YYYY-MM-DD.
 * Удалённых задач в списке нет, поэтому в метрики они не входят. Читают все роли.
 */
export async function getDeliveryMetrics(today: string): Promise<DeliveryMetrics> {
  const [{ items }, changes] = await Promise.all([
    getTaskList({ status: "all", sort: "due", today }),
    listTaskStatusChanges(),
  ]);
  return calculateDelivery(items, changes, today);
}
