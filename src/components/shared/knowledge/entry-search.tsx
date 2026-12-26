import { SearchIcon } from "lucide-react";
import Form from "next/form";

import type { KnowledgeQuery } from "@/app/(app)/knowledge/query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import messages from "@/messages/ru.json";
import { MAX_SEARCH_QUERY_LENGTH } from "@/modules/search/schema";

const t = messages.Knowledge;

/** Поиск по названию. Запрос уходит в адрес вместе с выбранным типом. */
export function EntrySearch({ query }: { query: KnowledgeQuery }) {
  return (
    <Form action="/knowledge" scroll={false} role="search" className="flex w-full max-w-md gap-2">
      {query.type !== null && <input type="hidden" name="type" value={query.type} />}
      <Input
        type="search"
        name="q"
        aria-label={t.searchLabel}
        placeholder={t.searchPlaceholder}
        maxLength={MAX_SEARCH_QUERY_LENGTH}
        defaultValue={query.q}
      />
      <Button type="submit" variant="outline">
        <SearchIcon aria-hidden data-icon="inline-start" />
        {t.searchSubmit}
      </Button>
    </Form>
  );
}
