import { ListTodoIcon, RotateCwIcon } from "lucide-react";

import { buildAssigneeTasksHref } from "@/app/(app)/tasks/query";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { PersonHit, TaskHit } from "@/modules/search/types";

import type { SearchState } from "./use-search-results";

const t = messages.Search;

/**
 * Второстепенный текст и значок строки. На подложке выделенной строки (accent) серый
 * muted-foreground в светлой теме не дотягивает до 4.5:1, поэтому там цвет основного текста.
 */
const SECONDARY_TEXT =
  "text-muted-foreground group-data-highlighted/search-item:text-accent-foreground";

/** Строка выпадающего списка: задача, человек или «Повторить» после ошибки. */
export type SearchItem =
  | { kind: "task"; key: string; label: string; href: string; hit: TaskHit }
  | { kind: "person"; key: string; label: string; href: string; hit: PersonHit }
  | { kind: "retry"; key: "retry"; label: string };

export type SearchGroup = { value: string; label: string | null; items: SearchItem[] };

/**
 * Группы для списка. «Повторить» — тоже пункт списка: до него можно дойти стрелками
 * и нажать Enter, не уходя из поля поиска.
 */
export function toSearchGroups(state: SearchState): SearchGroup[] {
  if (state.kind === "error") {
    return [
      { value: "actions", label: null, items: [{ kind: "retry", key: "retry", label: t.retry }] },
    ];
  }
  if (state.kind !== "done") return [];

  const tasks: SearchItem[] = state.results.tasks.map((hit) => ({
    kind: "task",
    key: `task-${hit.id}`,
    label: hit.title,
    href: `/tasks/${hit.id}`,
    hit,
  }));
  const people: SearchItem[] = state.results.people.map((hit) => ({
    kind: "person",
    key: `person-${hit.id}`,
    label: hit.fullName,
    href: buildAssigneeTasksHref(hit.id),
    hit,
  }));

  return [
    { value: "tasks", label: t.tasks, items: tasks },
    { value: "people", label: t.people, items: people },
  ].filter((group) => group.items.length > 0);
}

function Person({ name, caption }: { name: string; caption?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span aria-hidden>
        <UserAvatar name={name} size="sm" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{name}</span>
        {caption && <span className={cn("text-xs", SECONDARY_TEXT)}>{caption}</span>}
      </span>
    </span>
  );
}

/** Содержимое строки. Сам пункт (роль option, выделение) рисует Autocomplete.Item. */
export function SearchItemContent({ item }: { item: SearchItem }) {
  switch (item.kind) {
    case "task":
      return (
        <span className="flex w-full min-w-0 flex-col gap-1">
          <span className="truncate font-medium">{item.hit.title}</span>
          <span className={cn("flex items-center gap-2 text-xs", SECONDARY_TEXT)}>
            <StatusBadge status={item.hit.displayStatus} />
            <span className="truncate">{item.hit.assigneeName ?? t.unassigned}</span>
          </span>
        </span>
      );
    case "person":
      return (
        <span className="flex w-full items-center justify-between gap-2">
          <Person name={item.hit.fullName} caption={t.openTasks} />
          <ListTodoIcon aria-hidden className={cn("size-4 shrink-0", SECONDARY_TEXT)} />
        </span>
      );
    case "retry":
      return (
        <span className="flex items-center gap-2 font-medium">
          <RotateCwIcon aria-hidden className="size-4" />
          {item.label}
        </span>
      );
  }
}
