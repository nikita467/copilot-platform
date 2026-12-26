import { io } from "next/cache";
import { notFound } from "next/navigation";
import { cache } from "react";

import { getCurrentUser } from "@/lib/current-member";
import { getAiServiceCard, getAiServices } from "@/modules/ai-services/service";
import type { AiServiceCard, AiServiceCategory } from "@/modules/ai-services/types";

import { parseAiServiceId } from "./query";

// Контроллер раздела «AI-сервисы»: проверяет адрес и зовёт сервис. В базу не ходит.

export async function loadAiServices(category: AiServiceCategory | null) {
  // Читаем при каждом запросе: в заготовке страницы счётчики устарели бы.
  await io();
  await getCurrentUser();
  return getAiServices(category);
}

/**
 * Неверный id или сервиса нет — страница «Сервис не найден».
 * cache: заголовок вкладки и сама страница берут одну и ту же карточку.
 */
export const loadAiServiceCard = cache(async (rawId: string): Promise<AiServiceCard> => {
  await io();
  await getCurrentUser();
  const id = parseAiServiceId(rawId);
  const service = id === null ? null : await getAiServiceCard(id);
  if (service === null) notFound();
  return service;
});
