import { ListFilterIcon, ListTodoIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { AssigneeOptions } from "@/components/shared/tasks/assignee-options";
import { ReadOnlyBoard } from "@/components/shared/tasks/task-board/read-only-board";
import { TaskBoard } from "@/components/shared/tasks/task-board/task-board";
import { TaskListToolbar } from "@/components/shared/tasks/task-list-toolbar";
import { buttonVariants } from "@/components/ui/button";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { tourBlock } from "@/modules/tour/steps";

import { loadTaskBoard } from "./controller";
import { buildTaskListHref, type RawSearchParams } from "./query";

const t = messages.TasksPage;

/**
 * Вид «Доска»: фильтр по исполнителю, порядок внутри колонок и сама доска.
 * Фильтра по статусу нет — колонки и есть статусы.
 */
export async function TaskBoardSection({ params }: { params: RawSearchParams }) {
  const { columns, total, query, assignees, today } = await loadTaskBoard(params);
  const canEdit = await currentUserCan("tasks.edit");

  if (total === 0) {
    return (
      <EmptyState
        icon={ListTodoIcon}
        title={t.emptyTitle}
        description={canEdit ? t.emptyDescription : t.emptyReadOnly}
      />
    );
  }

  const shown = columns.reduce((sum, { items }) => sum + items.length, 0);
  const hrefFor = (assignee: string | null) => buildTaskListHref({ ...query, assignee });

  return (
    <div className="flex flex-col gap-4">
      <TaskListToolbar
        query={query}
        buildHref={buildTaskListHref}
        filter={
          <AssigneeOptions assignees={assignees} current={query.assignee} hrefFor={hrefFor} />
        }
      />
      {/* role="status": после смены фильтра скринридер сам прочитает, сколько задач осталось. */}
      <p role="status" className="text-sm text-muted-foreground">
        {t.shown.replace("{shown}", String(shown)).replace("{total}", String(total))}
      </p>
      {shown > 0 ? (
        <div {...tourBlock("board")}>
          {canEdit ? (
            // key: сообщение о прошлом переносе не должно остаться после смены фильтра.
            <TaskBoard
              key={query.assignee ?? "all"}
              columns={columns}
              sort={query.sort}
              today={today}
            />
          ) : (
            <ReadOnlyBoard columns={columns} />
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <EmptyState
            icon={ListFilterIcon}
            title={t.emptyBoardTitle}
            description={t.emptyBoardDescription}
          />
          <Link href={hrefFor(null)} className={buttonVariants({ variant: "outline" })}>
            {t.resetFilter}
          </Link>
        </div>
      )}
    </div>
  );
}
