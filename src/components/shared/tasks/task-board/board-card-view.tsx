import Link from "next/link";
import type { ReactNode, Ref } from "react";

import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { formatHours, formatRice } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { TaskListItem } from "@/modules/tasks/types";

const t = messages.TaskBoard;

const CARD = "flex flex-col gap-3 rounded-lg border bg-card p-3 text-sm text-card-foreground";

function Assignee({ name }: { name: string | null }) {
  if (name === null) {
    return <span className="text-muted-foreground">{messages.TasksPage.unassigned}</span>;
  }
  return (
    <span className="flex min-w-0 items-center gap-2">
      {/* Имя написано рядом, поэтому аватар скрыт от скринридера — иначе имя прозвучит дважды. */}
      <span aria-hidden>
        <UserAvatar name={name} size="sm" />
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

/** Метка «Просрочено», исполнитель, оценка и RICE — общие для карточки и её копии под курсором. */
function CardDetails({ task }: { task: TaskListItem }) {
  return (
    <>
      {task.displayStatus === "overdue" && <StatusBadge status="overdue" className="self-start" />}
      <Assignee name={task.assigneeName} />
      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <Metric label={t.estimate} value={formatHours(task.estimateHours)} />
        <Metric label={t.rice} value={formatRice(task.riceScore)} />
      </dl>
    </>
  );
}

/** Копия карточки, которая едет под курсором. Только картинка: скринридер её пропускает. */
export function BoardCardPreview({ task }: { task: TaskListItem }) {
  return (
    <div aria-hidden className={cn(CARD, "cursor-grabbing shadow-lg ring-2 ring-ring")}>
      <p className="font-medium">{task.title}</p>
      <CardDetails task={task} />
    </div>
  );
}

type BoardCardViewProps = {
  task: TaskListItem;
  /** Ручка и меню по бокам от названия. Без них карточку можно только читать. */
  handle?: ReactNode;
  menu?: ReactNode;
  ref?: Ref<HTMLElement>;
  className?: string;
};

/** Вид карточки на доске: название-ссылка и главные поля. */
export function BoardCardView({ task, handle, menu, ref, className }: BoardCardViewProps) {
  return (
    <article ref={ref} className={cn(CARD, "shadow-xs", className)}>
      <div className="flex items-start gap-1">
        {handle}
        <h3 className="min-w-0 flex-1 self-center font-medium">
          <Link
            href={`/tasks/${task.id}`}
            className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
          >
            {task.title}
          </Link>
        </h3>
        {menu}
      </div>
      <CardDetails task={task} />
    </article>
  );
}
