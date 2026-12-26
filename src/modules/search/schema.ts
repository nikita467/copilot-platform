import { z } from "zod";

/** Самый длинный запрос поиска. Длиннее — это уже не поиск, а ошибка или мусор. */
export const MAX_SEARCH_QUERY_LENGTH = 100;

/**
 * Параметры адреса /api/search?q=…
 * Нет q, пустая строка, одни пробелы или повтор параметра (?q=a&q=b) — «ничего не искать».
 * Слишком длинный запрос — ошибка: об этом стоит сказать человеку, а не молча обрезать.
 */
export const searchQuerySchema = z.object({
  q: z
    .string()
    .catch("")
    .transform((value) => value.trim())
    .pipe(z.string().max(MAX_SEARCH_QUERY_LENGTH)),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;

/** Разбор параметров адреса. null — запрос неверный (например, слишком длинный). */
export function parseSearchQuery(params: { q?: unknown }): SearchQuery | null {
  const parsed = searchQuerySchema.safeParse(params);
  return parsed.success ? parsed.data : null;
}
