// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { EMPTY_REPORT, FULL_REPORT } from "@/modules/reports/report-fixture";
import type { WeeklyReport } from "@/modules/reports/types";

import { loadWeeklyReport } from "./controller";
import { WeeklyReportSection } from "./weekly-report-section";

vi.mock("./controller", () => ({ loadWeeklyReport: vi.fn() }));
vi.mock("@/lib/current-member", () => ({ currentUserCan: vi.fn(async () => true) }));

const t = messages.Report;

async function open(report: WeeklyReport) {
  vi.mocked(loadWeeklyReport).mockResolvedValue(report);
  render(await WeeklyReportSection());
}

const section = (name: string) => within(screen.getByRole("region", { name }));

afterEach(cleanup);

it("все разделы отчёта на месте", async () => {
  await open(FULL_REPORT);
  const tasks = section(t.tasks.title);
  expect(tasks.getByRole("heading", { name: `${t.tasks.overdue} (2)` })).toBeTruthy();
  expect(tasks.getByRole("link", { name: "Задача 1" }).getAttribute("href")).toBe("/tasks/task-1");
  expect(tasks.getByText(/Исполнитель не назначен · Срок: 20 дек/)).toBeTruthy();
  expect(section(t.load.title).getByText("Алина")).toBeTruthy();
  expect(section(t.metrics.title).getByText("51%")).toBeTruthy();
  const rooms = section(t.rooms.title);
  expect(rooms.getByText("Берём в релиз")).toBeTruthy();
  expect(rooms.getByText("Задача: Анимации")).toBeTruthy();
});

it("в проекте ничего нет — одна подсказка вместо пустых разделов", async () => {
  await open(EMPTY_REPORT);
  expect(screen.getByText(t.emptyTitle)).toBeTruthy();
  expect(screen.queryByRole("region")).toBeNull();
});

it("неделя без событий — у каждого раздела своё «пусто»", async () => {
  await open({
    ...EMPTY_REPORT,
    tasks: { ...FULL_REPORT.tasks, overdue: [], created: [], closed: [] },
  });
  for (const text of [
    t.tasks.noOverdue,
    t.tasks.noCreated,
    t.tasks.noClosed,
    t.load.empty,
    t.metrics.empty,
    t.rooms.empty,
  ]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
});

it("кнопка «Скачать PDF» — по праву; без него короткое объяснение", async () => {
  await open(FULL_REPORT);
  expect(currentUserCan).toHaveBeenCalledWith("reports.export");
  expect(screen.getByRole("button", { name: t.pdf.download })).toBeTruthy();
  cleanup();

  vi.mocked(currentUserCan).mockResolvedValueOnce(false);
  await open(FULL_REPORT);
  expect(screen.queryByRole("button", { name: t.pdf.download })).toBeNull();
  expect(screen.getByText(t.pdf.readOnly)).toBeTruthy();
});
