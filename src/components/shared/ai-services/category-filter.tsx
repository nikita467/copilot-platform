import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import { AI_SERVICE_CATEGORIES, type AiServiceCategory } from "@/modules/ai-services/types";

const t = messages.AiServices;

type CategoryFilterProps = {
  current: AiServiceCategory | null;
  /** Адреса строит страница, чтобы компонент не знал про маршруты. */
  buildHref: (category: AiServiceCategory | null) => string;
};

/** Категории каталога. Это ссылки: фильтр живёт в адресе. */
export function CategoryFilter({ current, buildHref }: CategoryFilterProps) {
  return (
    <nav aria-label={t.filterLabel}>
      <ul className="flex flex-wrap gap-2">
        {[null, ...AI_SERVICE_CATEGORIES].map((category) => {
          const active = category === current;
          return (
            <li key={category ?? "all"}>
              <Link
                href={buildHref(category)}
                aria-current={active ? "true" : undefined}
                scroll={false}
                className={buttonVariants({
                  variant: active ? "secondary" : "outline",
                  size: "sm",
                })}
              >
                {category === null ? t.filterAll : t.categories[category]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
