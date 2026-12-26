import { Suspense } from "react";

import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";
import { RoleGate } from "@/components/shared/auth/role-gate";
import { RoleNotice } from "@/components/shared/auth/role-notice";
import { BoardSkeleton, ListSkeleton } from "@/components/shared/skeletons";
import { TaskViewSwitcher } from "@/components/shared/tasks/task-view-switcher";

import { BacklogSection } from "./backlog-section";
import { TaskBoardSection } from "./board-section";
import { TaskListSection } from "./list-section";
import {
  buildTaskListHref,
  parseTaskListQuery,
  type RawSearchParams,
  type TaskView,
} from "./query";

export const metadata = sectionMetadata("tasks");

/** Сколько строк у скелетона: по числу задач в демо-проекте, чтобы страница не прыгала. */
const SKELETON_ROWS = 11;
/** В бэклоге только «К выполнению» — строк меньше. */
const BACKLOG_SKELETON_ROWS = 4;

/**
 * Читает вид из адреса и показывает нужную секцию со своим скелетоном.
 * key у Suspense: при переключении вида сразу появляется скелетон нового вида, а не старые данные.
 */
async function TasksView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const params = await searchParams;
  const query = parseTaskListQuery(params);

  return (
    <div className="flex flex-col gap-4">
      <TaskViewSwitcher
        current={query.view}
        hrefFor={(view) => buildTaskListHref({ ...query, view })}
      />
      <RoleGate permission="tasks.edit" fallback={<RoleNotice />} />
      <ViewSection view={query.view} params={params} />
    </div>
  );
}

function ViewSection({ view, params }: { view: TaskView; params: RawSearchParams }) {
  switch (view) {
    case "board":
      return (
        <Suspense key="board" fallback={<BoardSkeleton />}>
          <TaskBoardSection params={params} />
        </Suspense>
      );
    case "backlog":
      return (
        <Suspense key="backlog" fallback={<ListSkeleton rows={BACKLOG_SKELETON_ROWS} />}>
          <BacklogSection />
        </Suspense>
      );
    case "list":
      return (
        <Suspense key="list" fallback={<ListSkeleton rows={SKELETON_ROWS} />}>
          <TaskListSection params={params} />
        </Suspense>
      );
  }
}

// С cacheComponents адрес можно читать только внутри Suspense, поэтому снаружи — общий скелетон.
export default function TasksPage({ searchParams }: PageProps<"/tasks">) {
  return (
    <Suspense fallback={<ListSkeleton rows={SKELETON_ROWS} />}>
      <TasksView searchParams={searchParams} />
    </Suspense>
  );
}
