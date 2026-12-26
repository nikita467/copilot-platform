import { ListTodoIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { ReadOnlyBoard } from "@/components/shared/tasks/task-board/read-only-board";
import { TaskBoard } from "@/components/shared/tasks/task-board/task-board";
import { TaskListToolbar } from "@/components/shared/tasks/task-list-toolbar";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { tourBlock } from "@/modules/tour/steps";

import { loadTaskBoard } from "./controller";
import { buildTaskListHref, type RawSearchParams } from "./query";

const t = messages.TasksPage;

/** Вид «Доска»: порядок внутри колонок и сама доска. Фильтра по статусу нет — колонки и есть статусы. */
export async function TaskBoardSection({ params }: { params: RawSearchParams }) {
  const { columns, total, query, today } = await loadTaskBoard(params);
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

  return (
    <div className="flex flex-col gap-4">
      <TaskListToolbar query={query} buildHref={buildTaskListHref} showStatusFilter={false} />
      <div {...tourBlock("board")}>
        {canEdit ? (
          <TaskBoard columns={columns} sort={query.sort} today={today} />
        ) : (
          <ReadOnlyBoard columns={columns} />
        )}
      </div>
    </div>
  );
}
