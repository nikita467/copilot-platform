import { ChartLineIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { ConversionCard } from "@/components/shared/reports/conversion-card";
import messages from "@/messages/ru.json";

import { loadConversion } from "./controller";

const t = messages.Dashboard;

/** Карточка «Конверсия оплаты» или подсказка, если данных ещё нет. */
export async function ConversionSection() {
  const trend = await loadConversion();
  if (trend === null) {
    return (
      <EmptyState icon={ChartLineIcon} title={t.emptyTitle} description={t.emptyDescription} />
    );
  }
  return <ConversionCard trend={trend} />;
}
