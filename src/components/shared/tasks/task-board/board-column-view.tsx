import type { ReactNode, Ref } from "react";

import { STATUS_APPEARANCE } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { getTaskStatusLabel } from "@/modules/tasks/task-status";
import type { TaskBoardColumn, TaskListItem } from "@/modules/tasks/types";

const t = messages.TaskBoard;

const countFormat = new Intl.NumberFormat("ru");

/**
 * На узком экране доска листается вбок: область получает фокус, чтобы листать стрелками.
 * relative: иначе невидимые подписи колонок отсчитывались бы от страницы и растягивали её вбок.
 */
export function BoardRegion({ children }: { children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={t.region}
      tabIndex={0}
      className="relative overflow-x-auto rounded-xl pb-2 outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      <div className="flex items-start gap-4">{children}</div>
    </div>
  );
}

type BoardColumnViewProps = {
  column: TaskBoardColumn;
  renderCard: (task: TaskListItem) => ReactNode;
  ref?: Ref<HTMLElement>;
  /** Над колонкой держат карточку. */
  highlighted?: boolean;
};

/**
 * Колонка доски — отдельная область с заголовком: скринридер назовёт её «В работе, область»,
 * а по заголовкам h2 можно прыгать между колонками.
 */
export function BoardColumnView({ column, renderCard, ref, highlighted }: BoardColumnViewProps) {
  const headingId = `board-column-${column.status}`;
  const { icon: Icon } = STATUS_APPEARANCE[column.status];
  const count = countFormat.format(column.items.length);

  return (
    <section
      ref={ref}
      aria-labelledby={headingId}
      className={cn(
        "flex min-h-40 w-72 shrink-0 flex-col gap-3 rounded-xl bg-muted/40 p-3 transition-colors motion-reduce:transition-none",
        highlighted && "bg-accent ring-2 ring-ring",
      )}
    >
      <h2 id={headingId} className="flex items-center gap-2 px-1 text-sm font-semibold">
        <Icon aria-hidden className="size-4 shrink-0" />
        {getTaskStatusLabel(column.status)}
        <span className="ml-auto text-xs font-medium text-muted-foreground tabular-nums">
          <span aria-hidden>{count}</span>
          <span className="sr-only">{t.columnCount.replace("{count}", count)}</span>
        </span>
      </h2>
      {column.items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
          {t.emptyColumn}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {column.items.map((task) => (
            <li key={task.id}>{renderCard(task)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
