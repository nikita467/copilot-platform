import type { StatUnit } from "@/components/shared/stat-card/change-line";
import type { GoodDirection } from "@/components/shared/stat-card/describe-change";
import { EMPTY_VALUE, formatNumber, formatRoubles, formatRoublesCompact } from "@/lib/format";
import type { AnyMetricKey } from "@/modules/metrics/types";

type MetricView = {
  format: (value: number | null) => string;
  /** В чём показано изменение: проценты или процентные пункты. */
  unit: StatUnit;
  goodDirection: GoodDirection;
};

const formatShare = (value: number | null) =>
  value === null ? EMPTY_VALUE : `${formatNumber(value)}%`;
const formatPerPerson = (value: number | null) =>
  formatNumber(value === null ? null : Math.round(value * 10) / 10);

/** Как показать каждую метрику и какое изменение считать хорошим. */
export const METRIC_VIEWS: Record<AnyMetricKey, MetricView> = {
  conversion: { format: formatShare, unit: "percent", goodDirection: "up" },
  failed: { format: formatShare, unit: "percent", goodDirection: "down" },
  operations: { format: formatNumber, unit: "number", goodDirection: "up" },
  amount: { format: formatRoublesCompact, unit: "number", goodDirection: "up" },
  averageAmount: { format: formatRoubles, unit: "number", goodDirection: "none" },
  refunded: { format: formatShare, unit: "percent", goodDirection: "down" },
  fastCredited: { format: formatShare, unit: "percent", goodDirection: "up" },
  // Больше открытий — не всегда лучше: люди могут возвращаться из-за ошибок.
  openingsPerPerson: { format: formatPerPerson, unit: "number", goodDirection: "none" },
  operationsPerPerson: { format: formatPerPerson, unit: "number", goodDirection: "up" },
};
