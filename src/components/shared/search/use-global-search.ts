"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import messages from "@/messages/ru.json";

import { toSearchGroups, type SearchItem } from "./search-items";
import { describeResults } from "./search-text";
import { useSearchResults, type SearchState } from "./use-search-results";

const t = messages.Search;

/** Текст под полем; его же озвучивает скринридер (Autocomplete.Status). null — сказать нечего. */
function statusText(state: SearchState): string | null {
  switch (state.kind) {
    case "idle":
      return null;
    case "loading":
      return t.loading;
    case "error":
      return state.message;
    case "done":
      return describeResults(state.query, state.results);
  }
}

/**
 * Общая логика поиска для компьютера и телефона: запрос, результаты и выбор строки.
 * `onNavigate` вызывается, когда выбран результат (не «Повторить») и открывается его страница.
 */
export function useGlobalSearch(onNavigate: () => void) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const { state, retry } = useSearchResults(value);

  function select(item: SearchItem) {
    if (item.kind === "retry") {
      retry();
      return;
    }
    setValue("");
    onNavigate();
    router.push(item.href);
  }

  return {
    value,
    setValue,
    kind: state.kind,
    status: statusText(state),
    groups: toSearchGroups(state),
    select,
  };
}
