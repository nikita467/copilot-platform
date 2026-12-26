import { FileTextIcon } from "lucide-react";

import { RoleNotice } from "@/components/shared/auth/role-notice";
import { EmptyState } from "@/components/shared/empty-state";
import { ConversionCard } from "@/components/shared/reports/conversion-card";
import { DownloadReportButton } from "@/components/shared/reports/download-report-button";
import { ReportRooms } from "@/components/shared/reports/report-rooms";
import { ReportSection } from "@/components/shared/reports/report-section";
import { ReportTasks } from "@/components/shared/reports/report-tasks";
import { TeamLoadTable } from "@/components/shared/team/team-load-table";
import { currentUserCan } from "@/lib/current-member";
import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate } from "@/lib/format";
import messages from "@/messages/ru.json";
import { tourBlock } from "@/modules/tour/steps";

import { loadWeeklyReport } from "./controller";

const t = messages.Report;

/** Отчёт за неделю. Пустой проект — подсказка вместо пяти пустых разделов. */
export async function WeeklyReportSection() {
  const { period, tasks, load, conversion, rooms } = await loadWeeklyReport();
  const canExport = await currentUserCan("reports.export");
  if (tasks.total === 0 && load.length === 0 && conversion === null && rooms.length === 0) {
    return <EmptyState icon={FileTextIcon} title={t.emptyTitle} description={t.emptyDescription} />;
  }

  const dates = { from: formatDueDate(period.from), to: formatDueDate(period.to) };
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">
          {t.title}: {fillTemplate(t.period, dates)}
        </h2>
        <p className="text-sm text-muted-foreground">{fillTemplate(t.periodNote, dates)}</p>
      </div>
      <div {...tourBlock("download")} className="self-start">
        {canExport ? <DownloadReportButton /> : <RoleNotice text={t.pdf.readOnly} />}
      </div>
      <ReportSection id="report-tasks" title={t.tasks.title}>
        <ReportTasks tasks={tasks} />
      </ReportSection>
      <ReportSection id="report-load" title={t.load.title}>
        {load.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.load.empty}</p>
        ) : (
          <TeamLoadTable load={load} />
        )}
      </ReportSection>
      <ReportSection id="report-metrics" title={t.metrics.title}>
        {conversion === null ? (
          <p className="text-sm text-muted-foreground">{t.metrics.empty}</p>
        ) : (
          <ConversionCard trend={conversion} />
        )}
      </ReportSection>
      <ReportSection id="report-rooms" title={t.rooms.title}>
        <ReportRooms rooms={rooms} />
      </ReportSection>
    </div>
  );
}
