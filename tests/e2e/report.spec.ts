import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { REPORT_PATH } from "@/components/shared/reports/report-path";
import messages from "@/messages/ru.json";
import { AGENT_IDS } from "@/seed/demo-agents";

import { loginAs } from "./support/login";

const t = messages.Report;

for (const name of ["nikita", "alina"] as const) {
  test(`${name}: открывает отчёт с дашборда и скачивает PDF`, async ({ page }) => {
    await loginAs(page, name, "/dashboard");
    await page.getByRole("link", { name: t.open }).click();
    await expect(page).toHaveURL(REPORT_PATH);
    await expect(page.getByRole("region", { name: t.rooms.title })).toBeVisible();

    const waiting = page.waitForEvent("download");
    await page.getByRole("button", { name: t.pdf.download }).press("Enter");
    const download = await waiting;
    expect(download.suggestedFilename()).toMatch(/^weekly-report-\d{4}-\d{2}-\d{2}\.pdf$/);
    const file = await readFile(await download.path());
    expect(file.subarray(0, 5).toString()).toBe("%PDF-");
    await expect(page.getByText(t.pdf.done)).toBeVisible();
  });
}

test("Денис читает отчёт со страницы агента, но файл сервер ему не отдаёт", async ({ page }) => {
  await loginAs(page, "denis", `/agents/${AGENT_IDS.reporter}`);
  await page.getByRole("link", { name: t.open }).click();
  await expect(page.getByRole("region", { name: t.tasks.title })).toBeVisible();
  await expect(page.getByText(t.pdf.readOnly)).toBeVisible();

  // Кнопки нет, но запрос можно отправить и без неё.
  const response = await page.request.post("/api/reports/weekly");
  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({ error: messages.Auth.forbidden });
});

test("без входа файл не отдаётся", async ({ request }) => {
  expect((await request.post("/api/reports/weekly")).status()).toBe(401);
});
