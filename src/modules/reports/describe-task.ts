import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { TaskListItem } from "@/modules/tasks/types";

const t = messages.Report.tasks;

/** Кто делает и к какому сроку: одинаково на странице и в PDF. */
export function describeTask({
  assigneeName,
  dueDate,
}: Pick<TaskListItem, "assigneeName" | "dueDate">): string {
  const assignee =
    assigneeName === null ? t.unassigned : fillTemplate(t.assignee, { name: assigneeName });
  if (dueDate === null) return assignee;
  return `${assignee} · ${fillTemplate(t.due, { date: formatDueDate(dueDate) })}`;
}
