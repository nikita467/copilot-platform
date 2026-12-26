import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import { AGENT_HISTORY_FILTERS, type AgentHistoryFilter } from "@/modules/agents/types";

const t = messages.Agents.history;

type AgentHistoryFilterProps = {
  current: AgentHistoryFilter;
  /** Адреса передаёт страница, чтобы компонент не знал про маршруты. */
  hrefs: Record<AgentHistoryFilter, string>;
};

/** «Все / Действия агента / Паузы и включения». Это ссылки: фильтр живёт в адресе. */
export function AgentHistoryFilterSwitcher({ current, hrefs }: AgentHistoryFilterProps) {
  return (
    <nav aria-label={t.filterLabel}>
      <ul className="flex flex-wrap gap-2">
        {AGENT_HISTORY_FILTERS.map((filter) => {
          const active = filter === current;
          return (
            <li key={filter}>
              <Link
                href={hrefs[filter]}
                aria-current={active ? "true" : undefined}
                scroll={false}
                className={buttonVariants({
                  variant: active ? "secondary" : "outline",
                  size: "sm",
                })}
              >
                {t.filters[filter]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
