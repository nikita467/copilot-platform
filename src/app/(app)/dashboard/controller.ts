import { io } from "next/cache";

import { getCurrentUser } from "@/lib/current-member";
import { getMetricTrend } from "@/modules/metrics/service";
import type { MetricTrend } from "@/modules/metrics/types";
import { getTeamLoad, type MemberLoad } from "@/modules/team/service";

// Контроллер дашборда: зовёт сервис. В базу не ходит.

/** Конверсия оплаты за последнюю неделю. null — данных ещё нет. */
export async function loadConversion(): Promise<MetricTrend | null> {
  // Читаем при каждом запросе: в заготовке страницы цифры устарели бы.
  await io();
  await getCurrentUser();
  return getMetricTrend("payment_conversion");
}

/** Нагрузка каждого участника по его незавершённым задачам. */
export async function loadWorkload(): Promise<MemberLoad[]> {
  await io();
  await getCurrentUser();
  return getTeamLoad();
}
