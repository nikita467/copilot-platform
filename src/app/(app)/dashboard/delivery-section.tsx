import { DeliveryMetrics } from "@/components/shared/delivery/delivery-metrics";

import { loadDelivery } from "./controller";

/** Темп команды: прогноз, cycle time и velocity. Ошибка — общий error.tsx. */
export async function DeliverySection() {
  return <DeliveryMetrics metrics={await loadDelivery()} />;
}
