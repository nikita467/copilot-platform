import { io } from "next/cache";

import { getCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import { getEnabledAiServiceId } from "@/modules/ai-services/service";
import { getDeliveryMetrics } from "@/modules/delivery/service";
import type { DeliveryMetrics } from "@/modules/delivery/types";
import { toAnomalyKey } from "@/modules/knowledge/anomaly-case";
import { findAnomalyCases } from "@/modules/knowledge/anomaly-case-service";
import type { MetricPeriod } from "@/modules/metrics/period";
import { getMetricChecks, getProductMetrics } from "@/modules/metrics/service";
import type { MetricCheck, ProductMetricsReport } from "@/modules/metrics/types";

// Контроллер дашборда: зовёт сервис. В базу не ходит.

/** Метрики платежей и переводов за период. */
export async function loadProductMetrics(period: MetricPeriod): Promise<ProductMetricsReport> {
  // Читаем при каждом запросе: в заготовке страницы цифры устарели бы.
  await io();
  await getCurrentUser();
  return getProductMetrics(period, toLocalIsoDate(new Date()));
}

/** Аномалия в баннере и id её разбора, если его уже сделали. */
export type BannerAnomaly = MetricCheck & { caseId: string | null };

/** Метрики, которые сейчас хуже своего обычного уровня. */
export async function loadAnomalies(): Promise<BannerAnomaly[]> {
  await io();
  await getCurrentUser();
  const checks = await getMetricChecks(toLocalIsoDate(new Date()));
  const anomalies = checks.filter(({ isAnomaly }) => isAnomaly);
  const cases = await findAnomalyCases(anomalies);
  return anomalies.map((check) => ({ ...check, caseId: cases.get(toAnomalyKey(check)) ?? null }));
}

/** Страница сервиса «Объяснение аномалии». null — сервиса нет или он выключен. */
export async function loadExplanationHref(): Promise<string | null> {
  const id = await getEnabledAiServiceId("anomaly_explanation");
  return id === null ? null : `/ai-services/${id}`;
}

/** Velocity, cycle time и прогноз на сегодня. */
export async function loadDelivery(): Promise<DeliveryMetrics> {
  await io();
  await getCurrentUser();
  return getDeliveryMetrics(toLocalIsoDate(new Date()));
}
