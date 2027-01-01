import { z } from "zod";

import {
  KNOWLEDGE_ENTRY_TYPES,
  LINK_TARGET_KINDS,
  type LinkTargetKind,
} from "@/modules/knowledge/types";
import { MAX_SEARCH_QUERY_LENGTH } from "@/modules/search/schema";

import { buildGraphHref, NO_KINDS } from "./graph-href";

/** Вид страницы: список записей или граф связей. */
export const KNOWLEDGE_VIEWS = ["list", "graph"] as const;

export type RawSearchParams = Record<string, string | string[] | undefined>;

const ALL_KINDS: LinkTargetKind[] = [...LINK_TARGET_KINDS];

/** «task,agent» → виды узлов. */
const kindsSchema = z
  .string()
  .transform((value) => (value === NO_KINDS ? [] : value.split(",")))
  .pipe(z.array(z.enum(LINK_TARGET_KINDS)))
  .transform((kinds) => ALL_KINDS.filter((kind) => kinds.includes(kind)));

/**
 * Параметры адреса /knowledge?type=…&q=… и /knowledge?view=graph&kinds=… Адрес может набрать
 * кто угодно: неверный вид — список, неверный тип — «Все», неверный или слишком длинный запрос —
 * пустой, неверные виды узлов — все. Нулевой символ база хранить не умеет.
 */
const querySchema = z.object({
  view: z.enum(KNOWLEDGE_VIEWS).catch("list"),
  kinds: kindsSchema.catch(ALL_KINDS),
  type: z.enum(KNOWLEDGE_ENTRY_TYPES).nullable().catch(null),
  q: z
    .string()
    .trim()
    .max(MAX_SEARCH_QUERY_LENGTH)
    .refine((value) => !value.includes("\0"))
    .catch(""),
});

export type KnowledgeQuery = z.infer<typeof querySchema>;

export function parseKnowledgeQuery(searchParams: RawSearchParams): KnowledgeQuery {
  return querySchema.parse(searchParams);
}

/**
 * Адрес страницы; значения по умолчанию в адрес не пишем.
 * Тип записи и поиск есть только в списке, виды узлов — только на графе.
 */
export function buildKnowledgeHref({ view, kinds, type, q }: KnowledgeQuery): string {
  if (view === "graph") return buildGraphHref(kinds);
  const params = new URLSearchParams();
  if (type !== null) params.set("type", type);
  if (q !== "") params.set("q", q);
  const query = params.toString();
  return query ? `/knowledge?${query}` : "/knowledge";
}

/** Версия записи приходит из браузера вместе с нажатием «Проверено». */
export const parseEntryVersion = (raw: unknown): string | null =>
  z.iso.datetime().safeParse(raw).data ?? null;

/** id из адреса или из браузера: всё, что не uuid, — null. */
export function parseKnowledgeId(raw: unknown): string | null {
  const result = z.uuid().safeParse(raw);
  return result.success ? result.data : null;
}
