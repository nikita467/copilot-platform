import { CircleHelpIcon, FlagIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { EditTaskButton } from "@/components/shared/tasks/task-card/edit-task-button";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { formatNumber, formatPercent, formatRice, formatWeeks } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { CreateTaskFormValues } from "@/modules/tasks/create-task-schema";
import type { AssigneeOption } from "@/modules/tasks/service";
import type { BacklogItem } from "@/modules/tasks/types";

const t = messages.Backlog;

/** Метка строки: иконка и текст, цвет — не единственный признак. Пары цветов проверены на 4.5:1. */
function Mark({
  icon: Icon,
  label,
  className,
}: {
  icon: LucideIcon;
  label: string;
  className: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}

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

/** Reach, Impact, Confidence, Effort и итог — та же формула, что и везде (calculateRiceScore). */
function RiceParts({ rice }: { rice: BacklogItem["rice"] }) {
  const parts = [
    { label: t.reach, value: formatNumber(rice.reach) },
    { label: t.impact, value: formatNumber(rice.impact) },
    { label: t.confidence, value: formatPercent(rice.confidence) },
    { label: t.effort, value: formatWeeks(rice.effort) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-5">
      {parts.map(({ label, value }) => (
        <div key={label} className="flex flex-col">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="tabular-nums">{value}</dd>
        </div>
      ))}
      <div className="flex flex-col">
        <dt className="text-xs text-muted-foreground">{t.score}</dt>
        <dd className="text-base font-semibold tabular-nums">{formatRice(rice.score)}</dd>
      </div>
    </dl>
  );
}

type BacklogRowProps = {
  item: BacklogItem;
  formValues: CreateTaskFormValues;
  /** null — роль не может менять задачи. */
  assignees: AssigneeOption[] | null;
};

/** Строка бэклога: место, название, исполнитель, разбивка RICE, метки и «Изменить RICE». */
export function BacklogRow({ item, formValues, assignees }: BacklogRowProps) {
  return (
    <article
      className={cn(
        "flex flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground sm:flex-row sm:items-start",
        item.isTopPick && "border-success/40",
      )}
    >
      {/* Место видно глазами; скринридер узнаёт его из нумерованного списка (<ol>). */}
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-lg font-semibold tabular-nums"
      >
        {item.rank}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 font-medium">
            <Link
              href={`/tasks/${item.id}`}
              className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
            >
              {item.title}
            </Link>
          </h3>
          {item.isTopPick && (
            <Mark
              icon={FlagIcon}
              label={t.topPick}
              className="border-success/30 bg-success/10 text-success"
            />
          )}
          {item.needsEstimate && (
            <Mark
              icon={CircleHelpIcon}
              label={t.needsEstimate}
              className="border-warning/30 bg-warning/10 text-warning"
            />
          )}
        </div>
        <Assignee name={item.assigneeName} />
        <RiceParts rice={item.rice} />
      </div>
      {assignees && (
        <EditTaskButton
          taskId={item.id}
          values={formValues}
          assignees={assignees}
          label={t.editRice}
          ariaLabel={t.editRiceFor.replace("{title}", item.title)}
        />
      )}
    </article>
  );
}
