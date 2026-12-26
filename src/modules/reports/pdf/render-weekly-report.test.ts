import { expect, it } from "vitest";

import { EMPTY_REPORT, FULL_REPORT, reportTask } from "@/modules/reports/report-fixture";

import { splitWord } from "./fonts";
import { renderWeeklyReport } from "./render-weekly-report";

/** Листы видны в файле и без разбора: у каждого свой MediaBox. */
const countPages = (pdf: Buffer) => pdf.toString("latin1").match(/\/MediaBox/g)?.length;

it("собирает PDF нашим шрифтом: встроенные не знают кириллицы", async () => {
  const pdf = await renderWeeklyReport(FULL_REPORT);
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  const text = pdf.toString("latin1");
  expect(text).toMatch(/\/BaseFont \/\w+\+Inter-Regular/);
  expect(text).toMatch(/\/BaseFont \/\w+\+Inter-SemiBold/);
  expect(text).not.toContain("Helvetica");
});

it("пустой отчёт — один лист, длинный список переходит на следующие", async () => {
  expect(countPages(await renderWeeklyReport(EMPTY_REPORT))).toBe(1);
  const overdue = Array.from({ length: 40 }, (_, i) => reportTask(i));
  const long = { ...FULL_REPORT, tasks: { ...FULL_REPORT.tasks, overdue } };
  expect(countPages(await renderWeeklyReport(long))).toBeGreaterThan(2);
});

it("обычные слова не рвёт, слишком длинные режет без потерь", () => {
  expect(splitWord("Константинопольский")).toEqual(["Константинопольский"]);
  const long = "ж".repeat(70);
  expect(splitWord(long).map((part) => part.length)).toEqual([30, 30, 10]);
  expect(splitWord(long).join("")).toBe(long);
});
