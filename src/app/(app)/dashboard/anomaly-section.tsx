import { AnomalyBanner } from "@/components/shared/product-metrics/anomaly-banner";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { loadAnomalies, loadExplanationHref } from "./controller";

const t = messages.MetricAnomaly;

/** Баннер об аномалии в метриках. Аномалий нет — на странице ничего. Ошибка — общий error.tsx. */
export async function AnomalySection() {
  const anomalies = await loadAnomalies();
  if (anomalies.length === 0) return null;
  // Кто не может запускать сервисы, того не зовём разбирать причины: просто ведём в каталог.
  const href = (await currentUserCan("aiServices.run")) ? await loadExplanationHref() : null;
  return (
    <AnomalyBanner
      anomalies={anomalies}
      href={href ?? "/ai-services"}
      linkText={href === null ? t.open : t.explain}
    />
  );
}
