"use client";

import { useEffect, useState } from "react";

import messages from "@/messages/ru.json";
import { MAX_SEARCH_QUERY_LENGTH } from "@/modules/search/schema";
import type { SearchResults } from "@/modules/search/types";

/** Пауза после последнего нажатия, прежде чем спросить сервер. */
export const SEARCH_DEBOUNCE_MS = 250;

export type SearchState =
  | { kind: "idle" }
  | { kind: "loading"; query: string }
  | { kind: "done"; query: string; results: SearchResults }
  | { kind: "error"; query: string; message: string };

type Failure = { query: string; attempt: number; message: string };

async function requestSearch(query: string, signal: AbortSignal): Promise<SearchResults> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : messages.Search.error;
    throw new Error(message);
  }
  return body as SearchResults;
}

/**
 * Результаты поиска для того, что сейчас в поле. Чтобы не дёргать базу зря:
 * пустой запрос не уходит на сервер; запрос уходит через паузу после последнего нажатия;
 * предыдущий запрос отменяется; уже найденное берётся из памяти страницы.
 * Состояние «ищем», «найдено», «пусто» выводится из данных, а не хранится отдельно.
 */
export function useSearchResults(input: string): { state: SearchState; retry: () => void } {
  const query = input.trim().slice(0, MAX_SEARCH_QUERY_LENGTH);
  const [cache, setCache] = useState<ReadonlyMap<string, SearchResults>>(() => new Map());
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);

  const cached = query === "" ? undefined : cache.get(query);

  useEffect(() => {
    if (query === "" || cached) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const results = await requestSearch(query, controller.signal);
        setCache((previous) => new Map(previous).set(query, results));
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : messages.Search.error;
        setFailure({ query, attempt, message });
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, cached, attempt]);

  let state: SearchState;
  if (query === "") state = { kind: "idle" };
  else if (cached) state = { kind: "done", query, results: cached };
  else if (failure?.query === query && failure.attempt === attempt)
    state = { kind: "error", query, message: failure.message };
  else state = { kind: "loading", query };

  return { state, retry: () => setAttempt((n) => n + 1) };
}
