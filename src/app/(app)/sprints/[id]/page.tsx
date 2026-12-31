import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { RoleNotice } from "@/components/shared/auth/role-notice";
import { AddSprintTasksButton } from "@/components/shared/sprints/sprint-page/add-sprint-tasks-button";
import { CloseSprintButton } from "@/components/shared/sprints/sprint-page/close-sprint-button";
import { EditSprintButton } from "@/components/shared/sprints/sprint-page/edit-sprint-button";
import { RemovedTasks } from "@/components/shared/sprints/sprint-page/removed-tasks";
import { SprintBurndown } from "@/components/shared/sprints/sprint-page/sprint-burndown";
import { SprintDays } from "@/components/shared/sprints/sprint-page/sprint-days";
import { SprintHeader } from "@/components/shared/sprints/sprint-page/sprint-header";
import { SprintTasks } from "@/components/shared/sprints/sprint-page/sprint-tasks";
import { SprintViewSwitcher } from "@/components/shared/sprints/sprint-page/sprint-view-switcher";
import { buttonVariants } from "@/components/ui/button";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { loadSprintBurndown, loadSprintDay, loadSprintPage } from "./controller";
import { buildSprintHref, parseSprintQuery } from "./query";

/** Заголовок вкладки — название спринта. */
export async function generateMetadata({ params }: PageProps<"/sprints/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { sprint } = await loadSprintPage(id);
  return { title: sprint.title };
}

/** Спринт: цель, даты и итоги, а под ними вкладка: список задач, работа по дням или остаток часов. */
export default async function SprintPage({ params, searchParams }: PageProps<"/sprints/[id]">) {
  const { id } = await params;
  const { view, day } = parseSprintQuery(await searchParams);
  const { sprint, can, candidates } = await loadSprintPage(id);
  const days = view === "days" ? await loadSprintDay(sprint.id, day) : null;
  const burndown = view === "burndown" ? await loadSprintBurndown(sprint.id) : null;
  // В закрытом спринте кнопок нет ни у кого: там своё объяснение, а не про роль.
  const readOnlyRole = !(await currentUserCan("sprints.plan"));
  const canCloseRole = await currentUserCan("sprints.manage");

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/sprints"
        className={buttonVariants({ variant: "ghost", className: "self-start" })}
      >
        <ArrowLeftIcon aria-hidden data-icon="inline-start" />
        {messages.Sprints.sprint.backToList}
      </Link>
      <SprintHeader
        sprint={sprint}
        actions={
          <>
            {can.manage && <EditSprintButton sprint={sprint} />}
            {/* Остаётся и после закрытия: в нём сообщение «Спринт закрыт» для скринридера. */}
            {canCloseRole && (
              <CloseSprintButton
                sprintId={sprint.id}
                closed={sprint.state === "closed"}
                unfinished={sprint.totals.tasks - sprint.totals.done}
              />
            )}
          </>
        }
      />
      {readOnlyRole && <RoleNotice />}
      <SprintViewSwitcher
        current={view}
        hrefFor={(value) => buildSprintHref(sprint.id, { view: value, day: null })}
      />
      {burndown && <SprintBurndown sprintId={sprint.id} state={sprint.state} burndown={burndown} />}
      {days && (
        <SprintDays
          sprint={sprint}
          {...days}
          hrefFor={(value) => buildSprintHref(sprint.id, { view: "days", day: value })}
        />
      )}
      {view === "tasks" && (
        <>
          <SprintTasks
            sprintId={sprint.id}
            tasks={sprint.tasks}
            canPlan={can.plan}
            actions={can.plan && <AddSprintTasksButton sprintId={sprint.id} tasks={candidates} />}
          />
          <RemovedTasks sprintId={sprint.id} tasks={sprint.removed} />
        </>
      )}
    </div>
  );
}
