import { beforeEach, describe, expect, it, vi } from "vitest";

import { recordAuditEvent } from "@/modules/audit/service";
import { exportWeeklyReport } from "@/modules/reports/export-service";
import { renderWeeklyReport } from "@/modules/reports/pdf/render-weekly-report";
import { FULL_REPORT } from "@/modules/reports/report-fixture";
import { getWeeklyReport } from "@/modules/reports/service";

vi.mock("@/modules/audit/service", () => ({ recordAuditEvent: vi.fn() }));
vi.mock("@/modules/reports/service", () => ({ getWeeklyReport: vi.fn() }));
vi.mock("@/modules/reports/pdf/render-weekly-report", () => ({ renderWeeklyReport: vi.fn() }));

const NOW = new Date("2026-12-24T12:00:00Z");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getWeeklyReport).mockResolvedValue(FULL_REPORT);
  vi.mocked(renderWeeklyReport).mockResolvedValue(Buffer.from("pdf"));
});

describe("выгрузка отчёта", () => {
  it("наблюдателю отказано: ни данных, ни файла, ни записи в журнал", async () => {
    const result = await exportWeeklyReport(NOW, { memberId: "m1", role: "viewer" });
    expect(result).toEqual({ success: false, forbidden: true });
    expect(getWeeklyReport).not.toHaveBeenCalled();
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it.each(["owner", "member"] as const)(
    "%s получает файл, в журнале — кто и период",
    async (role) => {
      const result = await exportWeeklyReport(NOW, { memberId: "m1", role });
      expect(result).toMatchObject({ success: true, fileName: "weekly-report-2026-12-24.pdf" });
      expect(recordAuditEvent).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          actorType: "human",
          actorMemberId: "m1",
          action: "run",
          entityType: "report",
          after: { kind: "weekly", format: "pdf", from: "2026-12-17", to: "2026-12-24" },
        }),
      );
    },
  );

  it("журнал не записался — файла нет; файл не собрался — нет записи", async () => {
    const actor = { memberId: "m1", role: "owner" } as const;
    vi.mocked(recordAuditEvent).mockRejectedValueOnce(new Error("нет базы"));
    await expect(exportWeeklyReport(NOW, actor)).rejects.toThrow("нет базы");

    vi.mocked(recordAuditEvent).mockClear();
    vi.mocked(renderWeeklyReport).mockRejectedValueOnce(new Error("нет шрифта"));
    await expect(exportWeeklyReport(NOW, actor)).rejects.toThrow("нет шрифта");
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });
});
