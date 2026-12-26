import { XIcon } from "lucide-react";
import Link from "next/link";

import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import messages from "@/messages/ru.json";

const t = messages.TasksPage;

type AssigneeFilterProps = {
  name: string;
  /** Адрес списка без фильтра по исполнителю. */
  resetHref: string;
};

/** «Исполнитель: Алина Петрова ×» — показывает, что список отфильтрован, и даёт сбросить фильтр. */
export function AssigneeFilter({ name, resetHref }: AssigneeFilterProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">{t.assigneeFilter}</span>
      <span className="inline-flex items-center gap-2 rounded-full border bg-card py-1 pr-1 pl-1">
        <span aria-hidden>
          <UserAvatar name={name} size="sm" />
        </span>
        <span className="font-medium">{name}</span>
        <Link
          href={resetHref}
          scroll={false}
          aria-label={t.assigneeReset.replace("{name}", name)}
          className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
        >
          <XIcon aria-hidden className="size-3.5" />
        </Link>
      </span>
    </div>
  );
}
