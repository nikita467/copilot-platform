import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import type { AnswerItem, AnswerSection, AssistantAnswer } from "@/modules/assistant/types";
import type { AuditEvent } from "@/modules/audit/types";
import { groupByEvents } from "@/modules/reports/weekly-activity";
import type { TaskListItem } from "@/modules/tasks/types";
import { isOverloaded } from "@/modules/team/load";
import type { MemberLoad } from "@/modules/team/service";

const t = messages.Assistant.weekly;

/** Больше в панели читать неудобно: остальное — одной строкой «И ещё». */
const MAX_ITEMS = 5;

function toSection(title: string, tasks: TaskListItem[]): AnswerSection {
  const items: AnswerItem[] = tasks
    .slice(0, MAX_ITEMS)
    .map(({ id, title }) => ({ title, task: { id, title } }));
  const rest = tasks.length - items.length;
  if (rest > 0) items.push({ title: fillTemplate(t.more, { count: rest }) });
  return { title, items };
}

function describeNow(tasks: TaskListItem[], load: MemberLoad[]): AnswerSection {
  const countOf = (status: TaskListItem["displayStatus"]) =>
    tasks.filter((task) => task.displayStatus === status).length;
  const overloaded = load.filter(isOverloaded);
  const names = overloaded.map(({ fullName, percent }) => `${fullName} (${percent}%)`).join(", ");
  return {
    title: t.now,
    items: [
      { title: fillTemplate(t.inProgress, { count: countOf("in_progress") }) },
      { title: fillTemplate(t.overdue, { count: countOf("overdue") }) },
      { title: names === "" ? t.noOverloaded : fillTemplate(t.overloaded, { names }) },
    ],
  };
}

/** «Отчёт за неделю» — что произошло по журналу и как дела сейчас. */
export function answerWeeklyReport(
  tasks: TaskListItem[],
  load: MemberLoad[],
  events: AuditEvent[],
): AssistantAnswer {
  const { created, closed, changed } = groupByEvents(tasks, events);
  const sections = [
    toSection(t.created, created),
    toSection(t.closed, closed),
    toSection(t.changed, changed),
  ].filter((section) => section.items.length > 0);

  return {
    mode: "demo",
    summary: fillTemplate(t.summary, {
      created: created.length,
      closed: closed.length,
      changed: changed.length,
    }),
    sections: [...sections, describeNow(tasks, load)],
    suggestions: [],
  };
}
