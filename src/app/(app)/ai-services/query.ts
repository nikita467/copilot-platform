import { z } from "zod";

import { AI_SERVICE_CATEGORIES, type AiServiceCategory } from "@/modules/ai-services/types";

export type RawSearchParams = Record<string, string | string[] | undefined>;

/** /ai-services?category=… Адрес может набрать кто угодно: неверное значение — «Все» (null). */
const querySchema = z.object({ category: z.enum(AI_SERVICE_CATEGORIES).nullable().catch(null) });

export function parseCategory(searchParams: RawSearchParams): AiServiceCategory | null {
  return querySchema.parse(searchParams).category;
}

export function buildCatalogHref(category: AiServiceCategory | null): string {
  return category === null ? "/ai-services" : `/ai-services?category=${category}`;
}

/** id из адреса или из браузера: всё, что не uuid, — null. */
export function parseAiServiceId(raw: unknown): string | null {
  const result = z.uuid().safeParse(raw);
  return result.success ? result.data : null;
}
