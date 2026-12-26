"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { SearchIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import messages from "@/messages/ru.json";
import { MAX_SEARCH_QUERY_LENGTH } from "@/modules/search/schema";

import type { SearchItem } from "./search-items";
import { SearchResults } from "./search-results";
import { useGlobalSearch } from "./use-global-search";
import { useSlashShortcut } from "./use-slash-shortcut";

const t = messages.Search;

/**
 * Поиск на узком экране: кнопка-лупа в шапке открывает его на весь экран.
 * Esc, удержание фокуса и aria у кнопки — силами Sheet (Base UI Dialog).
 */
export function MobileSearch() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const search = useGlobalSearch(() => setOpen(false));

  useSlashShortcut(triggerRef, () => setOpen(true));

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) search.setValue("");
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger
        ref={triggerRef}
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.open}
            aria-keyshortcuts="/"
            className="sm:hidden"
          />
        }
      >
        <SearchIcon aria-hidden />
      </SheetTrigger>
      {/* initialFocus: на сенсорном экране Base UI иначе ставит фокус на окно, а не в поле. */}
      <SheetContent
        side="top"
        showCloseButton={false}
        initialFocus={inputRef}
        finalFocus={triggerRef}
        className="gap-0 motion-reduce:transition-none data-[side=top]:h-dvh data-[side=top]:border-b-0"
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
          <SheetTitle className="truncate">{t.label}</SheetTitle>
          <SheetClose render={<Button variant="ghost" />}>{t.close}</SheetClose>
        </div>
        {/* inline + open: список лежит прямо в окне, без второго всплывающего слоя. */}
        <Autocomplete.Root
          inline
          open
          items={search.groups}
          value={search.value}
          onValueChange={search.setValue}
          filter={null}
          itemToStringValue={(item: SearchItem) => item.label}
          autoHighlight
        >
          <div role="search" className="relative shrink-0 px-4 pb-2">
            <SearchIcon
              aria-hidden
              className="pointer-events-none absolute top-2 left-6.5 size-4 text-muted-foreground"
            />
            <Autocomplete.Input
              ref={inputRef}
              aria-label={t.label}
              placeholder={t.placeholder}
              maxLength={MAX_SEARCH_QUERY_LENGTH}
              render={<Input type="search" className="pl-8" />}
            />
          </div>
          <div
            aria-busy={search.kind === "loading" || undefined}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4"
          >
            <SearchResults
              kind={search.kind}
              status={search.status ?? t.hint}
              onSelect={search.select}
            />
          </div>
        </Autocomplete.Root>
      </SheetContent>
    </Sheet>
  );
}
