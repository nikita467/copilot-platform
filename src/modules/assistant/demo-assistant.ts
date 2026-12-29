import { toLocalIsoDate } from "@/lib/date";
import { answerConversionDrop } from "@/modules/assistant/answers/conversion-drop";
import { answerOverdue } from "@/modules/assistant/answers/overdue";
import { answerOverload } from "@/modules/assistant/answers/overload";
import { answerPriorities } from "@/modules/assistant/answers/priorities";
import { answerWeeklyReport } from "@/modules/assistant/answers/weekly-report";
import type { Assistant, AssistantReaders } from "@/modules/assistant/service";
import { getReportStart } from "@/modules/reports/weekly-activity";

/** Ассистент-заготовка: читает данные через сервисы и собирает ответ по правилам, без ИИ. */
export function createDemoAssistant(readers: AssistantReaders): Assistant {
  const loadTasks = async (today: string) =>
    (await readers.getTaskList({ status: "all", sort: "due", today })).items;

  return {
    async answer(scenario, { now }) {
      const today = toLocalIsoDate(now);
      switch (scenario) {
        case "overdue":
          return answerOverdue(await loadTasks(today), today);
        case "overload": {
          const [load, backlog] = await Promise.all([readers.getTeamLoad(), readers.getBacklog()]);
          return answerOverload(load, backlog);
        }
        case "priorities":
          return answerPriorities(await readers.getBacklog());
        case "conversion_drop": {
          const [trend, tasks, backlog] = await Promise.all([
            readers.getConversionTrend("payments", today),
            loadTasks(today),
            readers.getBacklog(),
          ]);
          return answerConversionDrop({ trend, tasks, backlog, today });
        }
        case "weekly_report": {
          const [tasks, load, events] = await Promise.all([
            loadTasks(today),
            readers.getTeamLoad(),
            readers.listAuditEventsSince("task", getReportStart(now)),
          ]);
          return answerWeeklyReport(tasks, load, events);
        }
      }
    },
  };
}
