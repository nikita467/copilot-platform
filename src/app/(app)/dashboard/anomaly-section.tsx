import { AnomalyBanner } from "@/components/shared/product-metrics/anomaly-banner";

import { loadAnomalies } from "./controller";

/** Баннер об аномалии в метриках. Аномалий нет — на странице ничего. Ошибка — общий error.tsx. */
export async function AnomalySection() {
  return <AnomalyBanner anomalies={await loadAnomalies()} href="/ai-services" />;
}
