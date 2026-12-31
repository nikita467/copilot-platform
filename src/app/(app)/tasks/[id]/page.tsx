import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { RoleNotice } from "@/components/shared/auth/role-notice";
import { EditTaskButton } from "@/components/shared/tasks/task-card/edit-task-button";
import { RiceBreakdown } from "@/components/shared/tasks/task-card/rice-breakdown";
import { StatusSwitcher } from "@/components/shared/tasks/task-card/status-switcher";
import { TaskDetails } from "@/components/shared/tasks/task-card/task-details";
import { TaskHistory } from "@/components/shared/tasks/task-card/task-history";
import { buttonVariants } from "@/components/ui/button";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { loadAssigneeOptions, loadTaskCard, loadTaskSprint, toEditFormValues } from "./controller";

/** Заголовок вкладки — название задачи. */
export async function generateMetadata({ params }: PageProps<"/tasks/[id]">): Promise<Metadata> {
  const { id } = await params;
  const task = await loadTaskCard(id);
  return { title: task.title };
}

/** Карточка задачи: поля, правка, смена статуса, разбивка RICE и история изменений. */
export default async function TaskPage({ params }: PageProps<"/tasks/[id]">) {
  const { id } = await params;
  const canEdit = await currentUserCan("tasks.edit");
  const [task, sprint, assignees] = await Promise.all([
    loadTaskCard(id),
    loadTaskSprint(id),
    canEdit ? loadAssigneeOptions() : null,
  ]);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/tasks" className={buttonVariants({ variant: "ghost", className: "self-start" })}>
        <ArrowLeftIcon aria-hidden data-icon="inline-start" />
        {messages.TaskCard.backToList}
      </Link>
      <TaskDetails
        task={task}
        sprint={sprint}
        actions={
          assignees ? (
            <EditTaskButton
              taskId={task.id}
              values={toEditFormValues(task)}
              assignees={assignees}
            />
          ) : (
            <RoleNotice />
          )
        }
        footer={canEdit && <StatusSwitcher taskId={task.id} current={task.status} />}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <RiceBreakdown rice={task.rice} />
        <TaskHistory items={task.history} />
      </div>
    </div>
  );
}
