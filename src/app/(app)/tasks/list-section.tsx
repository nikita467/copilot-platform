import { CircleCheckIcon, ListFilterIcon, ListTodoIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { AssigneeFilter } from "@/components/shared/tasks/assignee-filter";
import { TaskListTable } from "@/components/shared/tasks/task-list-table";
import { TaskListToolbar } from "@/components/shared/tasks/task-list-toolbar";
import { buttonVariants } from "@/components/ui/button";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { loadTaskList } from "./controller";
import { buildTaskListHref, isJustCreated, type RawSearchParams } from "./query";

const t = messages.TasksPage;

/** Вид «Список»: фильтры (статус, исполнитель), порядок и таблица задач. */
export async function TaskListSection({ params }: { params: RawSearchParams }) {
  const { items, total, query, assignee } = await loadTaskList(params);
  const emptyTitle = assignee ? t.emptyAssigneeTitle : t.emptyFilterTitle;

  if (total === 0) {
    const canEdit = await currentUserCan("tasks.edit");
    return (
      <EmptyState
        icon={ListTodoIcon}
        title={t.emptyTitle}
        description={canEdit ? t.emptyDescription : t.emptyReadOnly}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {isJustCreated(params) && (
        <p role="status" className="flex items-center gap-2 text-sm font-medium">
          <CircleCheckIcon aria-hidden className="size-4 text-primary" />
          {t.created}
        </p>
      )}
      <TaskListToolbar query={query} buildHref={buildTaskListHref} />
      {assignee && (
        <AssigneeFilter
          name={assignee.fullName}
          resetHref={buildTaskListHref({ ...query, assignee: null })}
        />
      )}
      {/* role="status": после смены фильтра скринридер сам прочитает, сколько задач осталось. */}
      <p role="status" className="text-sm text-muted-foreground">
        {t.shown.replace("{shown}", String(items.length)).replace("{total}", String(total))}
      </p>
      {items.length > 0 ? (
        <TaskListTable items={items} sort={query.sort} />
      ) : (
        <div className="flex flex-col items-center gap-4">
          <EmptyState
            icon={ListFilterIcon}
            title={emptyTitle}
            description={t.emptyFilterDescription}
          />
          <Link
            href={buildTaskListHref({ ...query, status: "all", assignee: null })}
            className={buttonVariants({ variant: "outline" })}
          >
            {t.resetFilter}
          </Link>
        </div>
      )}
    </div>
  );
}
