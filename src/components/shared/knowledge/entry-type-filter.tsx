import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import { KNOWLEDGE_ENTRY_TYPES, type KnowledgeEntryType } from "@/modules/knowledge/types";

const t = messages.Knowledge;

type EntryTypeFilterProps = {
  current: KnowledgeEntryType | null;
  /** Адреса строит страница, чтобы компонент не знал про маршруты. */
  buildHref: (type: KnowledgeEntryType | null) => string;
};

/** Типы записей. Это ссылки: фильтр живёт в адресе. */
export function EntryTypeFilter({ current, buildHref }: EntryTypeFilterProps) {
  return (
    <nav aria-label={t.filterLabel}>
      <ul className="flex flex-wrap gap-2">
        {[null, ...KNOWLEDGE_ENTRY_TYPES].map((type) => {
          const active = type === current;
          return (
            <li key={type ?? "all"}>
              <Link
                href={buildHref(type)}
                aria-current={active ? "true" : undefined}
                scroll={false}
                className={buttonVariants({
                  variant: active ? "secondary" : "outline",
                  size: "sm",
                })}
              >
                {type === null ? t.filterAll : t.types[type]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
