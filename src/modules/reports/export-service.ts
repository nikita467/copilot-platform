import { randomUUID } from "node:crypto";

import { recordAuditEvent } from "@/modules/audit/service";
import { can, type Actor } from "@/modules/auth/permissions";
import { renderWeeklyReport } from "@/modules/reports/pdf/render-weekly-report";
import { getWeeklyReport } from "@/modules/reports/service";

export type ExportResult =
  { success: true; pdf: Buffer; fileName: string } | { success: false; forbidden: true };

/**
 * Отчёт за неделю файлом PDF (право reports.export). Порядок важен: сначала файл, потом запись
 * в журнал, и только потом файл уходит человеку. Не собрался PDF — в журнале нет лишнего события,
 * не записался журнал — нет и файла.
 */
export async function exportWeeklyReport(now: Date, actor: Actor): Promise<ExportResult> {
  if (!can(actor.role, "reports.export")) return { success: false, forbidden: true };

  const report = await getWeeklyReport(now);
  const pdf = await renderWeeklyReport(report);
  await recordAuditEvent({
    actorType: "human",
    actorMemberId: actor.memberId,
    action: "run",
    entityType: "report",
    // Сам файл не храним, записи в базе у него нет: id — номер этого скачивания.
    entityId: randomUUID(),
    before: null,
    after: { kind: "weekly", format: "pdf", ...report.period },
  });
  return { success: true, pdf, fileName: `weekly-report-${report.period.to}.pdf` };
}
