import { z } from "zod";

import { METRIC_PRODUCTS, MONITORED_METRIC_KEYS, type AnomalyRef } from "@/modules/metrics/types";

// Разбор аномалии (ADR 0021). Файл без импортов базы: им пользуются и компоненты.

/** Заготовка разбора: посчитанное сервисом. Сохраняет её только человек, через форму. */
export type AnomalyCaseDraft = { anomaly: AnomalyRef; title: string; problem: string };

/** entryId — уже сделанный разбор этой аномалии или null. */
export type AnomalyCaseView = AnomalyCaseDraft & { entryId: string | null };

const anomalyRefSchema = z.object({
  product: z.enum(METRIC_PRODUCTS),
  key: z.enum(MONITORED_METRIC_KEYS),
  day: z.iso.date(),
});

/** Аномалия приходит из браузера вместе с формой: всё неверное — null. */
export const parseAnomalyRef = (raw: unknown): AnomalyRef | null =>
  anomalyRefSchema.safeParse(raw).data ?? null;

export const toAnomalyKey = ({ product, key, day }: AnomalyRef) => `${product}:${key}:${day}`;

type AnomalyColumns = {
  anomalyProduct: AnomalyRef["product"] | null;
  anomalyMetric: AnomalyRef["key"] | null;
  anomalyDay: string | null;
};

export const toAnomalyColumns = ({ product, key, day }: AnomalyRef) =>
  ({ anomalyProduct: product, anomalyMetric: key, anomalyDay: day }) satisfies AnomalyColumns;

/** Колонки базы → аномалия. null — запись не про аномалию. */
export function fromAnomalyColumns(row: AnomalyColumns): AnomalyRef | null {
  const { anomalyProduct: product, anomalyMetric: key, anomalyDay: day } = row;
  return product && key && day ? { product, key, day } : null;
}
