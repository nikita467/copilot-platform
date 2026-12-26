import { daysBetween } from "@/lib/date";
import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate } from "@/lib/format";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import type { AssistantAnswer } from "@/modules/assistant/types";
import type { TaskListItem } from "@/modules/tasks/types";

const t = messages.Assistant.overdue;

/** «Что просрочено?» — статус «Просрочено» уже посчитан из срока сервисом задач. */
export function answerOverdue(tasks: TaskListItem[], today: string): AssistantAnswer {
  const overdue = tasks.filter((task) => task.displayStatus === "overdue");
  if (overdue.length === 0) {
    return { mode: "demo", summary: t.none, sections: [], suggestions: [] };
  }

  const items = overdue.map((task) => ({
    title: task.title,
    detail: fillTemplate(t.detail, {
      name: task.assigneeName ?? messages.Assistant.unassigned,
      date: formatDueDate(task.dueDate),
      days: countLabel(daysBetween(task.dueDate ?? today, today), t.days),
    }),
    task: { id: task.id, title: task.title },
  }));
  return {
    mode: "demo",
    summary: countLabel(overdue.length, t.summary),
    sections: [{ title: t.list, items }],
    suggestions: [],
  };
}
