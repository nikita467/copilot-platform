import { Autocomplete } from "@base-ui/react/autocomplete";
import { LoaderCircleIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { SearchItemContent, type SearchGroup, type SearchItem } from "./search-items";
import type { SearchState } from "./use-search-results";

type SearchResultsProps = {
  kind: SearchState["kind"];
  status: string | null;
  onSelect: (item: SearchItem) => void;
};

/** Статус и список результатов. Стоит внутри Autocomplete.Root: группы берутся из его items. */
export function SearchResults({ kind, status, onSelect }: SearchResultsProps) {
  return (
    <>
      <Autocomplete.Status
        className={cn(
          "flex items-center gap-2 px-2 py-1.5 text-xs",
          kind === "error" ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {kind === "loading" && (
          <LoaderCircleIcon
            aria-hidden
            className="size-3.5 animate-spin motion-reduce:animate-none"
          />
        )}
        {status}
      </Autocomplete.Status>
      <Autocomplete.List>
        {(group: SearchGroup) => (
          <Autocomplete.Group key={group.value} items={group.items} className="py-1">
            {group.label && (
              <Autocomplete.GroupLabel className="px-2 py-1 text-xs font-semibold text-muted-foreground">
                {group.label}
              </Autocomplete.GroupLabel>
            )}
            <Autocomplete.Collection>
              {(item: SearchItem) => (
                <Autocomplete.Item
                  key={item.key}
                  value={item}
                  onClick={() => onSelect(item)}
                  className="group/search-item flex cursor-default items-center rounded-md px-2 py-2 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  <SearchItemContent item={item} />
                </Autocomplete.Item>
              )}
            </Autocomplete.Collection>
          </Autocomplete.Group>
        )}
      </Autocomplete.List>
    </>
  );
}
