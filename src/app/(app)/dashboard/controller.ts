import { io } from "next/cache";

import { getCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import { getDeliveryMetrics } from "@/modules/delivery/service";
import type { DeliveryMetrics } from "@/modules/delivery/types";
import { getConversionTrend } from "@/modules/metrics/service";
import type { MetricTrend } from "@/modules/metrics/types";

// Контроллер дашборда: зовёт сервис. В базу не ходит.

/** Конверсия оплаты за последнюю неделю. null — данных ещё нет. */
export async function loadConversion(): Promise<MetricTrend | null> {
  // Читаем при каждом запросе: в заготовке страницы цифры устарели бы.
  await io();
  await getCurrentUser();
  return getConversionTrend("payments", toLocalIsoDate(new Date()));
}

/** Velocity, cycle time и прогноз на сегодня. */
export async function loadDelivery(): Promise<DeliveryMetrics> {
  await io();
  await getCurrentUser();
  return getDeliveryMetrics(toLocalIsoDate(new Date()));
}
