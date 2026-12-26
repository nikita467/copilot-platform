import type { AuditEvent } from "@/modules/audit/types";
import type { TaskListItem } from "@/modules/tasks/types";

// Что случилось с задачами за неделю. Один расчёт на ответ ассистента, страницу отчёта и PDF.

const REPORT_DAYS = 7;

export function getReportStart(now: Date): Date {
  return new Date(now.getTime() - REPORT_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * Раскладывает задачи по событиям за неделю. Закрытая — та, которую за неделю перевели в «Готово»
 * и она до сих пор готова. Созданная и сразу закрытая попадает в оба списка.
 * Удалённых задач в `tasks` нет, поэтому в отчёт они не входят.
 */
export function groupByEvents(tasks: TaskListItem[], events: AuditEvent[]) {
  const idsOf = (matches: (event: AuditEvent) => boolean) =>
    new Set(events.filter(matches).map((event) => event.entityId));
  const createdIds = idsOf((event) => event.action === "created");
  const closedIds = idsOf((event) => event.action === "updated" && event.after?.status === "done");
  const updatedIds = idsOf((event) => event.action === "updated");

  const created = tasks.filter((task) => createdIds.has(task.id));
  const closed = tasks.filter((task) => closedIds.has(task.id) && task.status === "done");
  const listed = new Set([...created, ...closed]);
  const changed = tasks.filter((task) => updatedIds.has(task.id) && !listed.has(task));
  return { created, closed, changed };
}
