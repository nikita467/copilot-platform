import {
  CalendarDaysIcon,
  ChartColumnDecreasingIcon,
  ListTodoIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.Sprints.sprint.views;

type View = "tasks" | "days" | "burndown";

const VIEWS: { value: View; label: string; icon: LucideIcon }[] = [
  { value: "tasks", label: t.tasks, icon: ListTodoIcon },
  { value: "days", label: t.days, icon: CalendarDaysIcon },
  { value: "burndown", label: t.burndown, icon: ChartColumnDecreasingIcon },
];

type SprintViewSwitcherProps = { current: View; hrefFor: (view: View) => string };

/** «Задачи / По дням / Остаток часов». Это ссылки: вид живёт в адресе, как в разделе «Задачи». */
export function SprintViewSwitcher({ current, hrefFor }: SprintViewSwitcherProps) {
  return (
    <nav aria-label={t.label}>
      <ul className="flex flex-wrap gap-2">
        {VIEWS.map(({ value, label, icon: Icon }) => {
          const active = value === current;
          return (
            <li key={value}>
              <Link
                href={hrefFor(value)}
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
