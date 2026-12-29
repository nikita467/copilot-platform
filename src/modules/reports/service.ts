import { toLocalIsoDate } from "@/lib/date";
import { listAuditEventsSince } from "@/modules/audit/service";
import { getConversionTrend } from "@/modules/metrics/service";
import type { WeeklyReport } from "@/modules/reports/types";
import { getReportStart, groupByEvents } from "@/modules/reports/weekly-activity";
import { getRoomResultsSince } from "@/modules/rooms/results-service";
import { filterTasksByStatus, sortTasks } from "@/modules/tasks/task-list";
import { getTaskBoard } from "@/modules/tasks/service";
import { getTeamLoad } from "@/modules/team/service";

// Отчёт только собирает готовые числа других разделов, своих расчётов здесь нет (ADR 0016).

/**
 * Отчёт за 7 дней до `now`. Статусы, просрочка и загрузка — на этот момент: прошлые состояния
 * мы не храним. Читают все роли.
 */
export async function getWeeklyReport(now: Date): Promise<WeeklyReport> {
  const today = toLocalIsoDate(now);
  const start = getReportStart(now);
  const [board, events, load, conversion, rooms] = await Promise.all([
    getTaskBoard({ sort: "due", today }),
    listAuditEventsSince("task", start),
    getTeamLoad(),
    getConversionTrend("payments", today),
    getRoomResultsSince(start),
  ]);
  const tasks = sortTasks(
    board.columns.flatMap(({ items }) => items),
    "due",
  );
  const { created, closed } = groupByEvents(tasks, events);

  return {
    period: { from: toLocalIsoDate(start), to: today },
    tasks: {
      total: board.total,
      byStatus: board.columns.map(({ status, items }) => ({ status, count: items.length })),
      overdue: filterTasksByStatus(tasks, "overdue"),
      created,
      closed,
    },
    load,
    conversion,
    rooms,
  };
}
