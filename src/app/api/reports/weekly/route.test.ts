import { beforeEach, expect, it, vi } from "vitest";

import { findCurrentUser } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import type { CurrentUser } from "@/modules/auth/types";
import { exportWeeklyReport } from "@/modules/reports/export-service";

import { POST } from "./route";

vi.mock("@/lib/current-member", () => ({ findCurrentUser: vi.fn() }));
vi.mock("@/modules/reports/export-service", () => ({ exportWeeklyReport: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(findCurrentUser).mockResolvedValue({ memberId: "me", role: "member" } as CurrentUser);
});

it("без входа — 401, отчёт не собирается", async () => {
  vi.mocked(findCurrentUser).mockResolvedValue(null);
  expect((await POST()).status).toBe(401);
  expect(exportWeeklyReport).not.toHaveBeenCalled();
});

it("нет права — 403 с объяснением", async () => {
  vi.mocked(exportWeeklyReport).mockResolvedValue({ success: false, forbidden: true });
  const response = await POST();
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({ error: messages.Auth.forbidden });
});

it("файл уходит как вложение, автор — из сессии, в кэше не остаётся", async () => {
  vi.mocked(exportWeeklyReport).mockResolvedValue({
    success: true,
    pdf: Buffer.from("%PDF-"),
    fileName: "weekly-report-2026-12-24.pdf",
  });
  const response = await POST();
  expect(exportWeeklyReport).toHaveBeenCalledWith(expect.any(Date), {
    memberId: "me",
    role: "member",
  });
  expect(response.headers.get("Content-Type")).toBe("application/pdf");
  expect(response.headers.get("Content-Disposition")).toContain("weekly-report-2026-12-24.pdf");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.text()).toBe("%PDF-");
});

it("сбой — 500 без подробностей", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(exportWeeklyReport).mockRejectedValue(new Error("password=secret"));
  const response = await POST();
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ error: messages.Report.pdf.error });
});
