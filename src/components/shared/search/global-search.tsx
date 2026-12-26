"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { SearchIcon } from "lucide-react";
import { useRef } from "react";

import { Input } from "@/components/ui/input";
import messages from "@/messages/ru.json";
import { MAX_SEARCH_QUERY_LENGTH } from "@/modules/search/schema";

import type { SearchItem } from "./search-items";
import { SearchResults } from "./search-results";
import { useGlobalSearch } from "./use-global-search";
import { useSlashShortcut } from "./use-slash-shortcut";

const t = messages.Search;

/**
 * Поиск в шапке: задачи по названию и люди по имени. Роль combobox, стрелки, Enter и Esc —
 * силами Base UI Autocomplete; отбор результатов делает сервер (filter={null}).
 * На узком экране поле скрыто, его заменяет MobileSearch.
 */
export function GlobalSearch() {
  const inputRef = useRef<HTMLInputElement>(null);
  const search = useGlobalSearch(() => inputRef.current?.blur());

  useSlashShortcut(inputRef, () => inputRef.current?.focus());

  return (
    <div role="search" className="relative hidden w-64 sm:block lg:w-80">
      <Autocomplete.Root
        items={search.groups}
        value={search.value}
        onValueChange={search.setValue}
        filter={null}
        itemToStringValue={(item: SearchItem) => item.label}
        autoHighlight
      >
        <SearchIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Autocomplete.Input
          ref={inputRef}
          aria-label={t.label}
          aria-keyshortcuts="/"
          placeholder={t.placeholder}
          maxLength={MAX_SEARCH_QUERY_LENGTH}
          render={<Input type="search" className="pr-8 pl-8" />}
        />
        {/* Подсказка для глаз; для скринридера то же говорит aria-keyshortcuts. */}
        <kbd
          aria-hidden
          title={t.shortcutHint}
          className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border bg-muted px-1.5 font-mono text-xs text-foreground"
        >
          /
        </kbd>

        <Autocomplete.Portal hidden={search.status === null}>
          <Autocomplete.Positioner sideOffset={4} align="start" className="z-50 outline-none">
            <Autocomplete.Popup
              aria-busy={search.kind === "loading" || undefined}
              className="w-(--anchor-width) max-w-(--available-width) min-w-80 rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10"
            >
              <div className="max-h-[min(var(--available-height),28rem)] overflow-y-auto overscroll-contain p-1">
                <SearchResults kind={search.kind} status={search.status} onSelect={search.select} />
              </div>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    </div>
  );
}
