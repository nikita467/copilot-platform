import { ListIcon, type LucideIcon, WaypointsIcon } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.Knowledge;

type View = "list" | "graph";

const VIEWS: { value: View; label: string; icon: LucideIcon; href: string }[] = [
  { value: "list", label: t.viewList, icon: ListIcon, href: "/knowledge" },
  { value: "graph", label: t.viewGraph, icon: WaypointsIcon, href: "/knowledge?view=graph" },
];

/** «Список / Граф». Это ссылки: вид живёт в адресе, как в разделе «Задачи». */
export function KnowledgeViewSwitcher({ current }: { current: View }) {
  return (
    <nav aria-label={t.viewLabel}>
      <ul className="flex gap-2">
        {VIEWS.map(({ value, label, icon: Icon, href }) => {
          const active = value === current;
          return (
            <li key={value}>
              <Link
                href={href}
                aria-current={active ? "true" : undefined}
                scroll={false}
                className={buttonVariants({
                  variant: active ? "secondary" : "outline",
                  size: "sm",
                })}
              >
                <Icon aria-hidden data-icon="inline-start" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
