import { io } from "next/cache";
import { notFound } from "next/navigation";
import { cache } from "react";

import { getCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import type { KnowledgeGraph } from "@/modules/knowledge/graph";
import { getKnowledgeGraph } from "@/modules/knowledge/graph-service";
import {
  getKnowledgeEntries,
  getKnowledgeEntryCard,
  getLinkTargets,
} from "@/modules/knowledge/service";
import type { KnowledgeEntryCard, LinkTargets } from "@/modules/knowledge/types";

import { parseKnowledgeId, type KnowledgeQuery } from "./query";

// Контроллер раздела «База знаний»: проверяет адрес и зовёт сервис. В базу не ходит.

export async function loadKnowledgeEntries({ type, q }: KnowledgeQuery) {
  // Читаем при каждом запросе: в заготовке страницы список устарел бы.
  await io();
  await getCurrentUser();
  return getKnowledgeEntries({ type, query: q });
}

export async function loadKnowledgeGraph(): Promise<KnowledgeGraph> {
  await io();
  await getCurrentUser();
  return getKnowledgeGraph(toLocalIsoDate(new Date()));
}

/**
 * Неверный id или записи нет — страница «Запись не найдена».
 * cache: заголовок вкладки и сама страница берут одну и ту же карточку.
 */
export const loadKnowledgeEntry = cache(async (rawId: string): Promise<KnowledgeEntryCard> => {
  await io();
  await getCurrentUser();
  const id = parseKnowledgeId(rawId);
  const entry = id === null ? null : await getKnowledgeEntryCard(id);
  if (entry === null) notFound();
  return entry;
});

export async function loadLinkTargets(entryId: string): Promise<LinkTargets> {
  await io();
  await getCurrentUser();
  return getLinkTargets(entryId);
}
